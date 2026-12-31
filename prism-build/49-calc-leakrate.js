// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 page: Leak Rate (Inflow Test), route leakrate, release 6.8. Engine: 48-calc-leak.js (WTS_leak, WTS_leakrate_compute).
//
//   A valve or a plug is closed, the pressure on one side is bled down and the closed volume is watched. The page says how much leaks past the barrier, how
//   sure that number is, and whether it is below the limit the user has chosen; before the test, how long it has to last. It never says that a barrier is
//   accepted or a well is safe. The page opens empty: an example must never stand on a report as if it were a test (More ▾ → Fill in the example, marked and
//   kept out of the reports as long as the readings are those of the example).
//
// Fields   lr_* (autosave, project files); readings lr_t_n, lr_p_n, lr_f_n, lr_vg_n (ft³), lr_vl_n (gal), n = 1 … 60; pieces of the volume lr_s_*_n, n = 1 … 12
//   (lr_s_w_n, lr_s_iw_n: walls behind the sizes, out of sight; type text, because the autosave leaves hidden controls out). The gauge step is lr_step: the box of the results is lr_res.
// Take from ▾ Well Schematic (WTS_schem_take.path) and Nodal Analysis (WTS_wp_model): the volume above a barrier. Nothing is written back.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null;
    var NR = 60, NS = 12, KEY = 'leakrate', LAST = null, PASTE = null;
    var TITLE = 'Leak Rate (Inflow Test)', SUB = 'Leak past a closed valve or plug, from a build-up, a bleed-off or a meter';
    function $(id) { return D && D.getElementById ? D.getElementById(id) : null; }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function str(id) { var e = $(id); return e ? String(e.value).trim() : ''; }
    function num(id) { var s = str(id); return s === '' ? NaN : parseFloat(s); }
    function U() { return G.WTS_units; }
    function metric() { var u = U(); return !!(u && u.getSystem && u.getSystem() === 'metric'); }
    function canon(f) { var u = U(); return u && u.runCanonical ? u.runCanonical(f) : f(); }
    function each(l, f) { [].forEach.call(l || [], f); }

    // ── numbers and units of the texts: the unit of the header, gas in Sm³ at 15 °C as the published limits are ──
    function sig(v, n) {
        if (!fin(v)) return '—'; var a = Math.abs(v), d = a === 0 ? 0 : Math.max(0, Math.min(8, (n || 3) - 1 - Math.floor(Math.log(a) / Math.LN10 + 1e-12))), x = +v.toFixed(d); return G.WTS_fmtNum ? G.WTS_fmtNum(x, 0, d) : String(x);
    }
    function cv(v, cat) { var u = U(); return metric() ? u.convertCategory(v, cat, 'imperial', 'metric') : v; }
    function lab(cat, imp) { var u = U(); return metric() && u.CATEGORIES[cat] ? u.CATEGORIES[cat].metric.label : imp; }
    function show(v, cat, imp, n) { return fin(v) ? sig(cv(v, cat), n || 3) + ' ' + lab(cat, imp) : '—'; }
    function fix(v, cat, imp, d, dm) { if (!fin(v)) return '—'; var x = cv(v, cat), k = metric() ? dm : d; return G.WTS_fmtNum ? G.WTS_fmtNum(x, k, k) + ' ' + lab(cat, imp) : x.toFixed(k) + ' ' + imp; }
    function psig(v) { return fix(v, 'pressureG', 'psig', Math.abs(v) < 100 ? 1 : 0, 0); }
    function degF(v) { return fix(v, 'temperature', '°F', 1, 1); }
    function FMT() {
        var L = G.WTS_leak, m = metric();
        return { num: sig, rate: function (q, gas) { var c = q * L.CM3_FT3; return gas ? (m ? { v: q * L.SM3, u: 'Sm³/min' } : { v: q, u: 'scf/min' }) : Math.abs(c) > 1000 ? { v: c / 1000, u: 'L/min' } : { v: c, u: 'cm³/min' }; },
            p: function (v) { return { v: cv(v, 'pressure'), u: lab('pressure', 'psi') }; }, T: function (v) { return { v: cv(v, 'temperature'), u: lab('temperature', '°F') }; }, vol: function (v) { return { v: cv(v, 'volumeFt3'), u: lab('volumeFt3', 'ft³') }; } };
    }
    function amount(N, gas) { return !fin(N) ? '—' : gas ? sig(metric() ? N * G.WTS_leak.SM3 : N, 3) + (metric() ? ' Sm³' : ' scf') : show(N * G.WTS_leak.GAL_FT3, 'volumeSmall', 'gal', 3); }

    // ── markup ────────────────────────────────────────────────────────
    function fg(id, label, val, extra) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="number" step="any" id="' + id + '" value="' + val + '"' + (extra || '') + '></div>'; }
    function txt(id, label, max) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><input type="text" id="' + id + '" value="" maxlength="' + max + '"></div>'; }
    function sel(id, label, opts, val) { return '<div class="fg-item"><label for="' + id + '">' + label + '</label><select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>'; }
    function card(t, h) { return '<div class="card"><div class="card-title">' + t + '</div><div class="fg">' + h + '</div></div>'; }
    var WHAT = [['', 'choose'], ['sssv', 'Downhole safety valve'], ['plug', 'Plug'], ['treevalve', 'Tree or surface valve'], ['packer', 'Packer'], ['annulus', 'Annulus'], ['other', 'Other']];
    function limitOpts() {                           // the rows that suit the barrier first
        var L = G.WTS_leak.limits(), w = str('lr_what'), l = L.filter(function (x) { return x.suits.indexOf(w) >= 0; }); l = l.concat(L.filter(function (x) { return l.indexOf(x) < 0; })); return [['', 'choose']].concat(l.map(function (x) { return [x.key, x.label]; }));
    }
    function tubs() {
        var T = G.WTS_tubulars, h = '<option value="">own size</option>'; if (!T) return h;
        [['tubing', 'Tubing'], ['casing', 'Casing'], ['drillpipe', 'Drill pipe']].forEach(function (g) { h += '<optgroup label="' + g[1] + '">' + T.list(g[0]).map(function (t) { return '<option value="' + esc(t.key) + '">' + esc(t.label.replace(/ (tubing|casing|drill pipe)(?= \(ID)/i, '')) + '</option>'; }).join('') + '</optgroup>'; }); return h;
    }
    function cell(id, aria) { return '<td><input type="number" step="any" id="' + id + '" value="" aria-label="' + aria + '"></td>'; }
    function html() {
        var h = '<div id="lr_root"><div class="cols-2"><div style="min-width:0">', k, u = Object.keys(G.WTS_leak.UNITS).map(function (x) { return [x, G.WTS_leak.UNITS[x][2]]; }), pipes = tubs();
        h += card('Test', sel('lr_what', 'Barrier tested', WHAT, '') + txt('lr_name', 'Name or position of the barrier', 60) + sel('lr_mode', 'Leak measured by', [['press', 'Pressure'], ['flow', 'Volume'], ['bubble', 'Bubbles']], 'press') +
            sel('lr_dir', 'In the volume the pressure', [['in', 'builds up'], ['out', 'falls']], 'in') + sel('lr_fill', 'The volume is filled with', [['', 'choose'], ['gas', 'Gas'], ['liquid', 'Liquid'], ['cap', 'Gas over liquid']], '') + sel('lr_leak', 'What leaks', [['', 'choose'], ['gas', 'Gas'], ['liquid', 'Liquid']], ''));
        h += card('Pressure and temperature', fg('lr_psrc', 'Pressure on the other side of the barrier (psig)', '', ' placeholder="at the gauge"') + fg('lr_T', 'Mean temperature of the volume (°F)', '') + fg('lr_dT', 'Temperature can have changed unseen by (°F)', '', ' placeholder="say it"') + fg('lr_step', 'Gauge resolution (psi)', '1'));
        h += card('At the meter', fg('lr_pm', 'Pressure at the meter or bucket (psig)', '0') + fg('lr_tm', 'Temperature at the meter or bucket (°F)', '60') + fg('lr_mstep', 'Smallest step of the gas meter (ft³)', '0.1') + fg('lr_mstepl', 'Smallest step of the measure (gal)', '0.1') + fg('lr_um', 'Meter error (%)', '2'));
        h += card('Bubbles', fg('lr_bn', 'Bubbles counted', '') + fg('lr_bt', 'Time of the count (min)', '') + fg('lr_bv', 'Caught in a measuring glass (ml)', '') + fg('lr_bk', 'Bubbles in the glass', '') + fg('lr_bd', 'Diameter of a bubble (mm)', '') + fg('lr_bh', 'Or the bore of the hose (in)', ''));
        h += card('Limit', sel('lr_lim', 'Limit', limitOpts(), '') + fg('lr_lim_v', 'Own limit', '') + sel('lr_lim_u', 'Unit of the limit', [['', 'choose']].concat(u), '') + txt('lr_lim_src', 'Source of the limit (procedure, clause)', 120) + fg('lr_det', 'Largest leak that may stay hidden', ''));
        h += card('Gas and errors', fg('lr_sg', 'Gas gravity (air = 1)', '0.65') + fg('lr_co2', 'CO2 (mol %)', '0') + fg('lr_h2s', 'H2S (mol %)', '0') + fg('lr_n2', 'N2 (mol %)', '0') + fg('lr_uV', 'Volume known within (%)', '2') + fg('lr_ucap', 'Gas volume at the start known within (%)', '20'));
        h += card('At full pressure', fg('lr_fp1', 'High side pressure (psig)', '', ' placeholder="as tested"') + fg('lr_fp2', 'Low side pressure (psig)', '0'));
        h += '<div class="card"><div class="card-title">Readings</div><div class="fg">' + fg('lr_from', 'Use readings from (min)', '', ' placeholder="all"') + fg('lr_to', 'to (min)', '', ' placeholder="all"') + '</div><div style="overflow-x:auto"><table class="dtable" id="lr_rows"><thead><tr><th>#</th><th data-wts-unit-label="timeMin">Time (min)</th><th class="lr-m-p" data-wts-unit-label="pressureG">Pressure (psig)</th><th class="lr-m-p" data-wts-unit-label="temperature">Temp. (°F)</th><th class="lr-m-g" data-wts-unit-label="volumeFt3">Collected (ft³)</th><th class="lr-m-l" data-wts-unit-label="volumeSmall">Collected (gal)</th></tr></thead><tbody>';
        for (k = 1; k <= NR; k++) h += '<tr><td>' + k + '</td>' + cell('lr_t_' + k, 'Reading ' + k + ', time') + cell('lr_p_' + k, 'Reading ' + k + ', pressure').replace('<td', '<td class="lr-m-p"') + cell('lr_f_' + k, 'Reading ' + k + ', temperature').replace('<td', '<td class="lr-m-p"') + cell('lr_vg_' + k, 'Reading ' + k + ', gas collected').replace('<td', '<td class="lr-m-g"') + cell('lr_vl_' + k, 'Reading ' + k + ', liquid collected').replace('<td', '<td class="lr-m-l"') + '</tr>';
        h += '</tbody></table></div></div>';
        // Volume
        h += card('Closed volume', sel('lr_vm', 'The volume is', [['sizes', 'from its pipes'], ['typed', 'typed']], 'sizes') + fg('lr_V', 'Closed volume (ft³)', '') + fg('lr_Vx', 'Extra volume: tree, hose (ft³)', '0') + fg('lr_H', 'True vertical height of the gas column (ft)', '', ' placeholder="not counted"') + fg('lr_cap', 'Gas volume at the start of the test (ft³)', '') + fg('lr_capmd', 'Or depth of the liquid level, MD (ft)', ''));
        h += '<div class="card"><div class="card-title">Pipes of the volume</div><div style="overflow-x:auto"><table class="dtable" id="lr_pipes"><thead><tr><th>Space</th><th>Pipe (outer one)</th><th data-wts-unit-label="lengthSmall">Its ID (in)</th><th data-wts-unit-label="lengthSmall">Inner pipe OD (in)</th><th data-wts-unit-label="length">Top MD (ft)</th><th data-wts-unit-label="length">Bottom MD (ft)</th></tr></thead><tbody>';
        for (k = 1; k <= NS; k++) h += '<tr><td><select id="lr_s_k_' + k + '" aria-label="Row ' + k + ', space"><option value="in">inside</option><option value="ann">between</option></select></td><td><select id="lr_s_tub_' + k + '" aria-label="Row ' + k + ', pipe">' + pipes + '</select><input type="text" class="rp-skip" hidden tabindex="-1" aria-hidden="true" id="lr_s_w_' + k + '"><input type="text" class="rp-skip" hidden tabindex="-1" aria-hidden="true" id="lr_s_iw_' + k + '"></td>' +
            cell('lr_s_id_' + k, 'Row ' + k + ', inside diameter') + cell('lr_s_od_' + k, 'Row ' + k + ', outside diameter of the inner pipe') + cell('lr_s_top_' + k, 'Row ' + k + ', top depth') + cell('lr_s_bot_' + k, 'Row ' + k + ', bottom depth') + '</tr>';
        h += '</tbody></table></div></div>';
        h += card('Liquid in the volume', sel('lr_liq', 'Liquid', [['water', 'Water or brine'], ['other', 'Other: enter its values']], 'water') + fg('lr_c', 'Compressibility (1/psi)', '') + fg('lr_al', 'Thermal expansion (1/°F)', '') + fg('lr_dVp', 'Volume pumped before the test (gal)', '') + fg('lr_dpp', 'for a rise of (psi)', '') + fg('lr_dp0', 'starting from (psig)', ''));
        // Plan
        h += card('Plan the test', fg('lr_pl_p', 'Start pressure of the volume (psig)', '') + fg('lr_pl_T', 'Temperature (°F)', '', ' placeholder="as on Test"') + fg('lr_pl_f', 'Error allowed, share of the limit (%)', '25'));
        return h + '</div><div style="min-width:0"><div id="lr_res"></div></div></div></div>';
    }
    var UNITS = { lr_psrc: 'pressureG', lr_T: 'temperature', lr_dT: 'tempDelta', lr_step: 'pressure', lr_pm: 'pressureG', lr_tm: 'temperature', lr_mstep: 'volumeFt3', lr_mstepl: 'volumeSmall', lr_um: 'percent', lr_bt: 'timeMin', lr_bh: 'lengthSmall', lr_sg: 'sg', lr_co2: 'percent', lr_h2s: 'percent', lr_n2: 'percent', lr_uV: 'percent', lr_ucap: 'percent', lr_fp1: 'pressureG', lr_fp2: 'pressureG',
        lr_from: 'timeMin', lr_to: 'timeMin', lr_V: 'volumeFt3', lr_Vx: 'volumeFt3', lr_H: 'length', lr_cap: 'volumeFt3', lr_capmd: 'length', lr_dVp: 'volumeSmall', lr_dpp: 'pressure', lr_dp0: 'pressureG', lr_pl_p: 'pressureG', lr_pl_T: 'temperature', lr_pl_f: 'percent' };

    // ── the calculation ───────────────────────────────────────────────
    function atm() { var B = G.WTS_baseConditions; try { var r = B && B.patm && B.patm.resolve ? B.patm.resolve(14.696) : null; return r && r.psia > 0 ? { v: r.psia, site: !!r.fromSetting } : { v: 14.696 }; } catch (e) { return { v: 14.696 }; } }
    function sizes() { var l = []; for (var k = 1; k <= NS; k++) l.push({ n: k, kind: str('lr_s_k_' + k), id: str('lr_s_id_' + k), od: str('lr_s_k_' + k) === 'ann' ? str('lr_s_od_' + k) : '', wall: str('lr_s_w_' + k), iwall: str('lr_s_iw_' + k), top: str('lr_s_top_' + k), bot: str('lr_s_bot_' + k) }); return l.filter(function (r) { return r.id + r.od + r.top + r.bot !== ''; }); }
    function input() {
        var m = str('lr_mode') || 'press', gas = str('lr_leak') !== 'liquid', rows = [], k; for (k = 1; k <= NR; k++) { var r = { n: k, t: str('lr_t_' + k), p: m === 'press' ? str('lr_p_' + k) : '', T: m === 'press' ? str('lr_f_' + k) : '', v: m === 'flow' ? str((gas ? 'lr_vg_' : 'lr_vl_') + k) : '' }; if (r.t + r.p + r.T + r.v !== '') rows.push(r); }
        return { what: str('lr_what'), mode: m, fill: str('lr_fill'), leak: str('lr_leak'), dir: m === 'press' ? str('lr_dir') : 'in', psrc: str('lr_psrc'), sg: str('lr_sg'), co2: str('lr_co2'), h2s: str('lr_h2s'), n2: str('lr_n2'), T: str('lr_T'), dT: str('lr_dT'), res: str('lr_step'), uV: str('lr_uV'), ucap: str('lr_ucap'), from: m === 'bubble' ? '' : str('lr_from'), to: m === 'bubble' ? '' : str('lr_to'), rows: rows,
            pm: str('lr_pm'), tm: str('lr_tm'), vstep: str(gas ? 'lr_mstep' : 'lr_mstepl'), um: str('lr_um'), bub: { n: str('lr_bn'), min: str('lr_bt'), ml: str('lr_bv'), k: str('lr_bk'), d_mm: str('lr_bd'), hose_in: str('lr_bh') },
            vol: str('lr_vm') === 'typed' ? { mode: 'typed', V: str('lr_V') } : { mode: 'sizes', rows: sizes(), extra: str('lr_Vx'), capmd: str('lr_cap') === '' && str('lr_fill') === 'cap' ? str('lr_capmd') : '' }, H: str('lr_H'), cap: str('lr_cap'), liq: str('lr_liq'), c: str('lr_c'), al: str('lr_al'), dVp: str('lr_dVp'), dpp: str('lr_dpp'), dp0: str('lr_dp0'),
            lim: { key: str('lr_lim'), v: str('lr_lim_v'), u: str('lr_lim_u'), src: str('lr_lim_src'), det: str('lr_det') }, full: { p1: str('lr_fp1'), p2: str('lr_fp2') }, pl: { p: str('lr_pl_p'), T: str('lr_pl_T'), f: str('lr_pl_f') }, patm: atm().v };
    }
    // field of an error → id
    var FIELD = { leak: 'lr_leak', fill: 'lr_fill', T: 'lr_T', V: 'lr_V', extra: 'lr_Vx', cap: 'lr_cap', capmd: 'lr_capmd', c: 'lr_c', al: 'lr_al', dVp: 'lr_dVp', dpp: 'lr_dpp', dp0: 'lr_dp0', from: 'lr_from', limU: 'lr_lim_u', limV: 'lr_lim_v', limSrc: 'lr_lim_src', lim: 'lr_lim', det: 'lr_det', sg: 'lr_sg', pm: 'lr_pm', tm: 'lr_tm', bn: 'lr_bn', bt: 'lr_bt', bv: 'lr_bv', plP: 'lr_pl_p', plT: 'lr_pl_T' };
    function fieldOf(e) {
        if (e.row && /^(id|od|top|bot)$/.test(e.field)) return 'lr_s_' + e.field + '_' + e.row; if (e.row && /^(t|p|T|v)$/.test(e.field)) return { t: 'lr_t_', p: 'lr_p_', T: 'lr_f_', v: str('lr_leak') === 'liquid' ? 'lr_vl_' : 'lr_vg_' }[e.field] + e.row;
        if (e.field === 't') return 'lr_t_1'; if (e.field === 'V' && str('lr_vm') !== 'typed') return 'lr_s_tub_1'; return FIELD[e.field] || '';
    }
    function calc() {
        var res = $('lr_res'); if (!res || !G.WTS_leakrate_compute) return null; var root = $('lr_root'), r, i = input(), st = G.WTS_state = G.WTS_state || {};
        each(root.querySelectorAll('.input-err'), function (e) { e.classList.remove('input-err'); }); r = G.WTS_leakrate_compute(i, { fmt: FMT() }); r.example = isExample(i); r.input = i; LAST = r; leftOver(r, i);
        if (r.errors.length) r.errors.forEach(function (e) { e.id = fieldOf(e); var f = $(e.id); if (f && String(f.value).trim() !== '') f.classList.add('input-err'); });
        res.innerHTML = results(r); draw(r);
        if (r.empty && !(r.plan && r.plan.ok)) delete st[KEY]; else st[KEY] = r.example ? { ok: false, example: true, ts: Date.now() } : { ok: !!r.ok, q: r.q, U: r.U, gas: r.gas, unit: r.gas ? 'scf/min' : 'ft3/min', limit: r.limit ? r.limit.q : null, limitName: r.limit ? r.limit.label : '', verdict: r.verdict ? r.verdict.st : null, verdictText: r.verdict ? r.verdict.text : '', dTstar: r.dTstar, V_ft3: r.vol && r.vol.ok ? r.vol.V : null, plan_min: r.plan && r.plan.ok ? r.plan.tNeed : null, errors: r.errors.map(function (e) { return e.text; }), ts: Date.now() };
        if (G.WTS_gridPaste) G.WTS_gridPaste.example(root.querySelectorAll('.card,#lr_res'), r.example); return r;
    }
    G.calcLeakRate = function () { return canon(calc); };

    // ── results ───────────────────────────────────────────────────────
    function row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function line(st, t) { return '<div style="color:var(--' + { ok: 'green', warn: 'yellow', bad: 'red' }[st] + ')">' + { ok: '✓ ', warn: '⚠ ', bad: '✗ ' }[st] + esc(t) + '</div>'; }
    function box(t, h) { return '<div class="rbox"><div class="rbox-title">' + t + '</div>' + h + '</div>'; }
    function rate(q, gas) { return q < 0 ? '−' + W.rate(-q, gas) : W.rate(q, gas); }
    // a rate with its ±: the ± to two figures, the rate to the same place
    function pm(q, u, unit) { var a = Math.abs(u), d = a > 0 ? Math.max(0, Math.min(8, 1 - Math.floor(Math.log(a) / Math.LN10 + 1e-12))) : 3, f = function (x) { return G.WTS_fmtNum ? G.WTS_fmtNum(x, d, d) : x.toFixed(d); }; return (q < 0 && f(-q) !== f(0) ? '−' : '') + f(Math.abs(q)) + ' ± ' + f(a) + ' ' + unit; }
    function pmRate(q, u, gas) { var k = W.F.rate(Math.max(Math.abs(q), Math.abs(u)), gas), f = k.v / Math.max(Math.abs(q), Math.abs(u)); return fin(f) ? pm(q * f, u * f, k.u) : pm(0, 0, k.u); }
    var W = null;
    function limitText(l) { if (!l) return 'none chosen'; if (l.zero) return 'no leak' + (l.det ? ' (up to ' + sig(l.det.v, 4) + ' ' + l.det.u + ' may stay hidden)' : ''); var a = sig(l.v, 4) + ' ' + l.u, b = W.rate(l.q, LAST.gas); return a === b || b.split(' ')[1] === l.u ? a : a + ' (' + b + ')'; }
    function results(r) {
        W = G.WTS_leak.words(FMT()); var h = '', i = r.input, gas = r.gas, a = atm();
        if (r.errors.length) h += '<div class="val-error"><strong>Please fix the following:</strong><ul>' + r.errors.map(function (e) { return '<li data-k="' + esc(e.id) + '">' + esc(e.text) + '.</li>'; }).join('') + '</ul></div>';
        else if (r.empty) h += '<div class="pgk-wait rp-skip lr-wait" data-wts-pane="test">Enter the readings, or <b>More ▾</b>, <b>Fill in the example</b>. A pasted table or a file goes in with <b>Import ▾</b>. Before a test the tab <b>Plan the test</b> says how long it has to last.</div>';
        else {
            var v = r.verdict, P = r.parts, unitQ = function (x) { return rate(x, gas); };
            var b = (v.text ? line(v.st || 'warn', v.text) : '') + row('Leak rate', pmRate(r.q, r.U, gas)) + row(gas ? 'Per hour' : 'Per day', gas ? pm(r.q * 60 * (metric() ? G.WTS_leak.SM3 : 1), r.U * 60 * (metric() ? G.WTS_leak.SM3 : 1), metric() ? 'Sm³/h' : 'scf/h') : pm(cv(r.q * 1440 / 5.614583, 'liquidRate'), cv(r.U * 1440 / 5.614583, 'liquidRate'), lab('liquidRate', 'bbl/d')));
            b += row('At most, 95 %', W.rate(r.atMost, gas, true)) + (r.resolved ? '' : row('Told from the noise', 'no: there may be no leak at all')) + row('Limit', esc(limitText(r.limit))); if (r.limit) b += row('Source of the limit', esc(r.limit.key === 'own' ? r.limit.source : r.limit.label));
            if (r.dp1 != null) b += row('Tested difference', Math.abs(r.dp1 - r.dp2) < 0.5 ? W.p(r.dp1) : W.p(r.dp1).replace(/ \S+$/, '') + ' to ' + W.p(r.dp2)); b += row('Total in the test', amount(r.total, gas) + ' in ' + W.min(r.dt)); if (r.mlmin) b += row('Gas in the bubbles, as seen', sig(r.mlmin, 3) + ' ml/min');
            h += box('Leak Rate', b);
            b = row('Scatter of the readings', r.mode === 'bubble' ? 'not known' : r.fit.n > 2 ? unitQ(P.fit) : 'not known with two readings') + row(r.mode === 'press' ? 'One step of the gauge' : r.mode === 'flow' ? 'One step of the meter' : 'One bubble', unitQ(P.res)) + row('Temperature change nobody saw', P.T === null ? 'not given' : unitQ(P.T)) + row(r.mode === 'press' ? 'Closed volume' : r.mode === 'flow' ? 'Meter' : 'Size of a bubble', unitQ(P.V)); if (P.cap > 0) b += row(i.fill === 'cap' ? 'Gas volume at the start' : 'Gas in the liquid, softer in the test', unitQ(P.cap)); if (P.Z > 0) b += row('Gas factor Z from the gravity', unitQ(P.Z));
            if (r.scatter != null) b += row('Scatter around the line', W.p(r.scatter)); if (r.halves) b += row('First half, second half', unitQ(r.halves[0]) + ', ' + unitQ(r.halves[1])); if (r.left) b += row('Readings left out by from … to', String(r.left)); h += box('Parts of the ±, 95 %', b);
            if (r.mode === 'press') {
                var tn = fin(r.dTstar) ? degF(r.tNo) + ' (' + (r.dTstar >= 0 ? '+' : '−') + show(Math.abs(r.dTstar), 'tempDelta', '°F', 3) + ')' : r.tNoSide > 0 ? 'more than ' + show(200, 'tempDelta', '°F') + ' of warming' : 'more than ' + show(60, 'tempDelta', '°F') + ' of cooling';
                b = row('Pressure at the end', psig(r.pl - r.atm)) + row('It would be, without a leak', fin(r.pNo) ? psig(r.pNo) : 'below vacuum') + row('Temperature part of the change', r.measT ? r.thermal === null ? '—' : sig(100 * r.thermal, 3) + ' %' : 'not measured') + row('Temperature that alone does it', tn); h += box('Without Any Leak', b);
                h += '<div class="rbox lr-chart"><div class="rbox-title">Pressure in the Test</div><div class="chart-wrap"><canvas id="lr_cv" width="720" height="300"></canvas></div></div>';
            } else if (r.mode === 'flow') h += '<div class="rbox lr-chart"><div class="rbox-title">Collected in the Test</div><div class="chart-wrap"><canvas id="lr_cv" width="720" height="300"></canvas></div></div>';
            if (r.mode !== 'bubble') h += table(r);
            var X = r.full; b = X.ok ? row('From, to', sig(cv(X.p1, 'pressureG'), 4) + ' to ' + sig(cv(X.p2, 'pressureG'), 4) + ' ' + lab('pressureG', 'psig')) + row('If the leak is a fixed small opening', W.rate(X.qOpen, gas)) + row('If the leak is a tight seep', W.rate(X.qSeep, gas)) : row('Not worked out', esc(X.why)); h += box('At Full Pressure', b + '<div style="font-size:12px;color:var(--text2);margin-top:4px">' + (X.ok ? 'Two cases, not two limits: a leak that opens with the pressure can be above both. ' : '') + 'A seat or an elastomer can seal better or worse at another pressure. Only a test at that pressure shows it.</div>');
            var w = r.warnings.map(function (x) { return line('warn', x.text); }).join(''); if (r.tGaps) w += line('warn', 'Temperature of ' + r.tGaps + (r.tGaps === 1 ? ' reading' : ' readings') + ' taken straight in time between the measured ones.'); if (w) h += '<div class="rbox wts-pane-off" inert aria-hidden="true"><div class="rbox-title">Checks</div>' + w + '</div>';      // its lines stand at the top; the box is for the report
        }
        if (r.vol && r.vol.ok) h += volumeBox(r); else h += '<div class="pgk-wait rp-skip lr-wait" data-wts-pane="volume">The closed volume stands here as soon as its pipes are entered. <b>Take from ▾</b> brings them from the well schematic.</div>';
        h += planBox(r);
        if (!r.empty && !r.errors.length || r.plan && r.plan.ok) h += '<div><b>Notes</b> The amount of gas or liquid that came in is worked out at every reading from pressure and temperature; the leak is the slope of a straight line through these amounts. ' +
            'Standard cubic feet are at 60 °F and 14.696 psia here, whatever the header says, because the limits are; 1 Sm³ is 1 m³ at 15 °C. The pressure on the other side counts as the gauge of the volume would read it, without the weight of the column between gauge and barrier.' + (a.site ? ' Atmospheric pressure ' + fix(a.v, 'pressureA', 'psia', 3, 2) + ' (site setting).' : '') + '</div>' +
            '<div><b>Notes</b> Limits: the gas balance at one temperature reproduces a published example. The parts for temperature, gas column, liquid and gas over liquid are ' + G.WTS_leak.LABEL + '; the uncertainty, the plan and the full pressure rest on assumptions. Not counted: gas that dissolves or comes out, stretch of the steel by heat, two barriers in a row. This page does not accept a barrier.</div>';
        return h;
    }
    function table(r) {
        var press = r.mode === 'press', gas = r.gas, m = metric(), k = gas ? (m ? G.WTS_leak.SM3 : 1) : G.WTS_leak.GAL_FT3 * (m ? cv(1, 'volumeSmall') : 1), au = gas ? (m ? 'Sm³' : 'scf') : lab('volumeSmall', 'gal'), s = r.out ? -1 : 1, big = Math.max.apply(null, r.y.map(Math.abs)) * k, d = big >= 100 ? 1 : big >= 1 ? 2 : 4, f = function (x, n) { if (Math.abs(x) < 0.5 * Math.pow(10, -n)) x = 0; return G.WTS_fmtNum ? G.WTS_fmtNum(x, n, n) : x.toFixed(n); };
        return box(press ? 'Readings and Amounts' : 'Readings', '<div style="overflow-x:auto"><table class="dtable"><thead><tr><th>#</th><th>Time (min)</th>' + (press ? '<th>Pressure (' + lab('pressureG', 'psig') + ')</th><th>Temp. (' + lab('temperature', '°F') + ')</th><th>' + (r.out ? 'Went out' : 'Came in') + ' (' + au + ')</th>' : '<th>Collected (' + au + ')</th>') + '<th>Off the line (' + au + ')</th></tr></thead><tbody>' + r.rows.map(function (x, i) {
            return '<tr><td>' + x.n + '</td><td>' + sig(x.t, 5) + '</td>' + (press ? '<td>' + f(cv(x.p - r.atm, 'pressureG'), m ? 0 : r.input.res < 1 ? 2 : 0) + '</td><td>' + (x.est ? '(' : '') + f(cv(x.T, 'temperature'), 1) + (x.est ? ')' : '') + '</td>' : '') + '<td>' + f(s * r.y[i] * k, d) + '</td><td>' + f(s * (r.y[i] - r.fit.a - r.fit.b * x.t) * k, d) + '</td></tr>'; }).join('') + '</tbody></table></div>');
    }
    function volumeBox(r) {
        var V = r.vol, h = row('Closed volume', show(V.V, 'volumeFt3', 'ft³', 4)); if (V.rows.length) { V.rows.forEach(function (x) { h += row('Row ' + x.n + (x.ann ? ', between two pipes' : ', inside'), show(x.V, 'volumeFt3', 'ft³', 4) + (metric() ? '' : ' (' + show(x.V / 5.614583, 'volume', 'bbl', 4) + ')')); }); if (V.extra) h += row('Extra', show(V.extra, 'volumeFt3', 'ft³', 4)); }
        if (V.cap !== null) h += row('Gas over the liquid', show(V.cap, 'volumeFt3', 'ft³', 4));
        var deg = metric() ? 1.8 : 1, perDeg = 'Pressure change per 1 ' + lab('tempDelta', '°F');      // one degree of the unit system, not 0.56 °C
        if (r.ok && r.mode === 'press' && r.input.fill === 'liquid') { var c = r.v.c + r.v.cp; h += row('Pumped for ' + W.p(100, 3), show(V.V * c * 100 * G.WTS_leak.GAL_FT3, 'volumeSmall', 'gal', 3) + (r.stiff ? ' (measured)' : ' (worked out)')) + row(perDeg, W.p(r.al / c * deg)); }
        else if (r.ok && r.mode === 'press' && r.input.fill === 'gas') h += row(perDeg, W.p(-r.dNdT / r.dNdp * deg));
        return box('Closed Volume', h);
    }
    function planBox(r) {
        var P = r.plan; if (!P || !P.ok) return '<div class="pgk-wait rp-skip lr-wait" data-wts-pane="plan">' + (P ? 'Not worked out yet: ' + esc(P.why) + '.' : 'Enter the start pressure. The volume, the gas, the gauge and the limit are those of the other tabs.') + '</div>';
        var h = row('Change at the limit', (P.rise < 0 ? '−' : '') + W.p(Math.abs(P.rise)) + ' a minute') + row('Shortest useful time', W.min(P.tNeed)) + row('of that the gauge alone', W.min(P.tGauge)); P.at.forEach(function (a) { h += row('Pressure after ' + a.t + ' min at the limit', a.full ? 'reaches the pressure of the other side' : psig(a.p)); });
        if (P.tSrc !== null) h += row('Pressure of the other side reached after', W.min(P.tSrc)); if (P.tSteady) h += row('Leak steady up to', psig(P.pSteady) + ' (' + W.min(P.tSteady) + ')'); h += P.codes.map(function (c) { return line('warn', c.text); }).join(''); if (P.dT === null) h += line('warn', 'The unseen temperature change is not entered: the time counts the gauge only.');
        return box('Test Plan', h + '<div style="font-size:12px;color:var(--text2);margin-top:4px">At the limit of ' + esc(limitText(r.limit || G.WTS_leak.limitOf(r.input.lim, r.input.leak))) + ' the error of gauge and temperature is then ' + sig(100 * P.f, 3) + ' % of it. Take six readings or more.</div>');
    }
    // ── chart ─────────────────────────────────────────────────────────
    function draw(r) {
        var c = $('lr_cv'); if (!c || typeof drawLineChart !== 'function' || !r.ok) return; var ds, o, P = r.rows, n = P.length, t0 = P[0].t, tl = P[n - 1].t, ql = r.limit ? r.limit.zero ? r.limit.det && r.limit.det.q : r.limit.q : null, s = r.out ? -1 : 1;
        if (r.mode === 'press') {
            var y = function (p) { return cv(p - r.atm, 'pressureG'); }, Tat = function (t) { for (var i = 1; i < n; i++) if (t <= P[i].t) return P[i - 1].T + (P[i].T - P[i - 1].T) * (t - P[i - 1].t) / (P[i].t - P[i - 1].t); return P[n - 1].T; }, at = []; for (var k = 0; k <= 12; k++) at.push(t0 + (tl - t0) * k / 12);
            var curve = function (N) { var p = P[0].p, out = []; at.some(function (t) { p = r.pOf(N(t), Tat(t), p); if (!fin(p)) return true; out.push({ x: t, y: y(p) }); return false; }); return out; };
            ds = [{ label: 'Readings', data: P.map(function (x) { return { x: x.t, y: y(x.p) }; }), color: '#58a6ff', width: .4 }, { label: 'Line through the amounts', data: curve(function (t) { return r.fit.a + r.fit.b * t; }), color: '#f0883e', points: false }, { label: 'Without a leak', data: curve(function () { return 0; }), color: '#3fb950', dash: [5, 4], points: false }];
            var all = [].concat.apply([], ds.map(function (d) { return d.data.map(function (q) { return q.y; }); })), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all), span = Math.max(hi - lo, cv(5, 'pressure'));
            if (ql) { var L = curve(function (t) { return s * ql * (t - t0); }), cut = [], top = hi + 2 * span, low = lo - 2 * span; L.some(function (q, i) { if (q.y <= top && q.y >= low) { cut.push(q); return false; } if (i) { var a = L[i - 1], e = q.y > top ? top : low; cut.push({ x: a.x + (q.x - a.x) * (e - a.y) / (q.y - a.y), y: e }); } return true; }); if (cut.length > 1) ds.push({ label: 'At the limit', data: cut, color: '#f85149', dash: [2, 3], points: false }); }
            o = { xLabel: 'Time (min)', yLabel: 'Pressure (' + lab('pressureG', 'psig') + ')' };
        } else {
            var g = r.gas ? (metric() ? G.WTS_leak.SM3 : 1) : G.WTS_leak.GAL_FT3 * (metric() ? cv(1, 'volumeSmall') : 1), au = r.gas ? (metric() ? 'Sm³' : 'scf') : lab('volumeSmall', 'gal'); ds = [{ label: 'Readings', data: P.map(function (x, i) { return { x: x.t, y: r.y[i] * g }; }), color: '#58a6ff', width: .4 }, { label: 'Line', data: [t0, tl].map(function (t) { return { x: t, y: (r.fit.a + r.fit.b * t) * g }; }), color: '#f0883e', points: false }];
            if (ql) { var ym = 3 * Math.max.apply(null, r.y.map(Math.abs)) || ql, te = Math.min(tl, t0 + ym / ql); ds.push({ label: 'At the limit', data: [{ x: t0, y: 0 }, { x: te, y: ql * (te - t0) * g }], color: '#f85149', dash: [2, 3], points: false }); } o = { xLabel: 'Time (min)', yLabel: 'Collected (' + au + ')' };
        }
        var go = function (x) { drawLineChart(x, ds, o); }; if (G.WTS_pageKit && G.WTS_pageKit.chart) G.WTS_pageKit.chart(c, go); else go(c);
    }

    // ── example ───────────────────────────────────────────────────────
    var EX = [500, 505, 511, 516, 521, 527, 532];
    function rowIds() { var l = []; for (var k = 1; k <= NR; k++) ['t', 'p', 'f', 'vg', 'vl'].forEach(function (x) { l.push('lr_' + x + '_' + k); }); return l; }
    function sizeIds() { var l = []; for (var k = 1; k <= NS; k++) ['k', 'tub', 'w', 'iw', 'id', 'od', 'top', 'bot'].forEach(function (x) { l.push('lr_s_' + x + '_' + k); }); return l; }
    function blankSizes() { var v = {}; sizeIds().forEach(function (id) { v[id] = /_k_/.test(id) ? 'in' : ''; }); return v; }
    function isExample(i) { return i.mode === 'press' && i.rows.length === EX.length && i.rows.every(function (r, k) { return Math.abs(+r.t - 5 * k) < 1e-9 && Math.abs(+r.p - EX[k]) < 1e-6 && r.T === ''; }) && Math.abs(+i.psrc - 2500) < 1e-6; }
    // own values in the volume of the example: never a pass
    function leftOver(r, i) {
        var v = i.vol, p = v.rows && v.rows[0], is = function (a, b, d) { return Math.abs(+a - b) <= d; }; if (r.example || !r.ok || i.mode !== 'press' || v.mode === 'typed' || v.rows.length !== 1 || !(is(i.H, 1480, 0.5) && is(v.extra, 2, 0.01) && is(p.id, 2.992, 1e-3) && is(p.top, 0, 0.5) && is(p.bot, 1500, 0.5))) return;
        r.warnings.unshift({ code: 'EX', block: true, text: 'The closed volume is still that of the example: enter your own pipes and depths on Volume.' }); if (r.verdict.st === 'ok') { r.verdict.st = 'warn'; r.verdict.text = 'No pass yet: the leak was worked out with the closed volume of the example.'; }
    }
    function example() {
        var v = {}; rowIds().forEach(function (id) { v[id] = ''; }); Object.assign(v, blankSizes()); EX.forEach(function (p, k) { v['lr_t_' + (k + 1)] = 5 * k; v['lr_p_' + (k + 1)] = p; });
        Object.assign(v, { lr_what: 'sssv', lr_name: '', lr_mode: 'press', lr_dir: 'in', lr_fill: 'gas', lr_leak: 'gas', lr_psrc: 2500, lr_T: 80, lr_dT: 1, lr_step: 1, lr_lim: 'us_sssv', lr_lim_v: '', lr_lim_u: '', lr_lim_src: '', lr_det: '', lr_sg: 0.65, lr_co2: 0, lr_h2s: 0, lr_n2: 0, lr_uV: 2, lr_ucap: 20, lr_fp1: '', lr_fp2: 0, lr_from: '', lr_to: '', lr_vm: 'sizes', lr_V: '', lr_Vx: 2, lr_H: 1480, lr_cap: '', lr_capmd: '', lr_pl_p: 500, lr_pl_T: '', lr_pl_f: 25,
            lr_s_k_1: 'in', lr_s_tub_1: 'tubing-3.5-9.3', lr_s_w_1: 0.254, lr_s_id_1: 2.992, lr_s_top_1: 0, lr_s_bot_1: 1500 });
        write('Example: a safety valve at ' + show(1500, 'length', 'ft', 4) + ' with gas above it. Its values stay out of the reports.', v, 'The example stands there already'); tab('test');
    }
    function write(t, v, none) { return (G.WTS_gridPaste ? G.WTS_gridPaste.write : G.WTS_perfkit.change)(t, v, none); }
    function frame() { return G.WTS_pageKit && G.WTS_pageKit.get ? G.WTS_pageKit.get(KEY) : null; }
    function tab(t) { var F = frame(); if (F) F.tab(t); }

    // ── pasted readings: clock times and long records ─────────────────
    var CLOCK = /^(?:(\S+)[ T]+)?(\d{1,2}):(\d{2})(?::(\d{2}(?:[.,]\d+)?))?\s*([ap]m)?$/i;
    function days(s) {                               // a date as day number: ISO, or d/m/y read both ways
        var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s), a; if (m) return [Date.UTC(+m[1], m[2] - 1, +m[3]) / 864e5]; m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/.exec(s); if (!m) return null; a = +m[3] < 100 ? 2000 + +m[3] : +m[3]; var out = [];
        [[m[1], m[2]], [m[2], m[1]]].forEach(function (x) { if (+x[1] >= 1 && +x[1] <= 12 && +x[0] >= 1 && +x[0] <= 31) out.push(Date.UTC(a, x[1] - 1, +x[0]) / 864e5); }); return out.length ? out : null;
    }
    // text with a column of clock times → the same table with minutes since its first row; {text, note} | {error} | null: nothing of that kind
    function clock(text) {
        var P = G.WTS_gridPaste, L = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(function (l) { return /[\t;]/.test(l) ? l : l.replace(/^(\s*(?:\d[\d./-]{5,9}[ T]+)?\d{1,2}:\d{2}(?::\d{2}(?:[.,]\d+)?)?(?:\s*[ap]m)?)[\s,]+(.*)$/i, function (x, a, b) { return a.trim() + '\t' + (/,/.test(b) && !/\s/.test(b.trim()) ? b.split(',').join('\t') : b.trim().split(/[,\s]\s*/).join('\t')); }); });
        var split = L.some(function (l) { return /\t/.test(l); }); if (split) L = L.map(function (l) { return /\t|;/.test(l) || !l.trim() ? l : l.trim().split(/\s*,\s*|\s{2,}|\s(?=[A-Za-z])/).join('\t'); });
        var R = P.cells(L.join('\n')), heads = [], c = -1, at = -1, i, k; while (R.length && !R[0].some(function (x) { return CLOCK.test(x) || /^[-+]?[\d.,]+$/.test(x); })) heads.push(R.shift());
        if (!R.length) return null; for (k = 0; k < R[0].length; k++) if (R.every(function (r) { return !r[k] && r.every(function (x) { return !x; }) || CLOCK.test(r[k] || ''); })) { c = k; break; } if (heads[0]) heads[0] = names(heads[0]);
        if (c < 0) return heads[0] && heads[0].__new ? { text: heads.concat(R).map(function (r) { return r.join('\t'); }).join('\n'), note: '' } : null;
        var over = 0, day = 0, last = null, first = null, d0 = null, err = '', out = R.map(function (r, n) {
            var m = CLOCK.exec(r[c]), h = +m[2] % (m[5] ? 12 : 24) + (/p/i.test(m[5] || '') ? 12 : 0), t = h * 60 + +m[3] + (m[4] ? parseFloat(m[4].replace(',', '.')) / 60 : 0), dd = m[1] ? days(m[1]) : null; if (err) return r; if (m[1] && !dd) { err = 'Row ' + (n + 1) + ': the date “' + m[1] + '” is not read. Write it as 2026-12-30, or leave the dates out'; return r; }
            if (dd) { if (d0 === null) d0 = dd; var x = dd.map(function (q, j) { return q - d0[Math.min(j, d0.length - 1)]; }), same = x.every(function (q) { return q === x[0]; }); if (!same && dd.length > 1) { err = 'Row ' + (n + 1) + ': the date “' + m[1] + '” can be read in two ways. Write it as 2026-12-30'; return r; } day = x[0]; }
            else if (last !== null && t <= last) { over++; if (over > 1) { err = 'Row ' + (n + 1) + ': the clock goes back a second time. Give the dates too, or minutes'; return r; } day++; }
            last = t; if (first === null) first = t + day * 1440; var o = r.slice(); o[c] = String(+(t + day * 1440 - first).toFixed(4)); return o; });
        if (err) return { error: err }; if (heads[0]) heads[0][c] = 'Time (min)'; if (heads[1]) heads[1][c] = '';
        return { text: heads.concat(out).map(function (r) { return r.map(function (x) { return x; }).join('\t'); }).join('\n').replace(/(^|\t)(\d+\.\d+)(?=\t)/g, function (x, a, b) { return c === 0 && !a && decimalComma() ? a + b.replace('.', ',') : x; }), note: 'clock times counted from the first reading' + (over ? ', over midnight' : '') };
    }
    function decimalComma() { var f = G.WTS_numFormat; return !!(f && f.decimalComma && f.decimalComma()); }
    // two columns called t: the first is the time. One t beside a column of time is the temperature, and so is a t with °C or °F
    function names(h) {
        var was = h.join('\t'); h = h.map(function (x) { return String(x).replace(/^\s*t(?=\s*[(\[]\s*(deg\.?\s*|°\s*)?[cf]\s*[)\]]\s*$)/i, 'Temperature'); }); if (h.join('\t') !== was) h.__new = true;
        var t = [], time = false; h.forEach(function (x, i) { var w = String(x).toLowerCase().replace(/[(\[].*$/, '').trim(); if (w === 't') t.push(i); if (/^(time|elapsed|min|dt|clock|date)/.test(w)) time = true; }); if (!t.length || (t.length === 1 && !time)) return h; var o = h.slice(), re = /^\s*t/i; o.__new = true;
        t.forEach(function (i, k) { o[i] = String(o[i]).replace(re, !time && !k ? 'Time' : 'Temperature'); }); return o;
    }
    function group(r) {                              // a long record: 60 groups of equal time
        var n = r.rows.length; if (n <= NR) return r; var ok = r.rows.filter(function (x) { return fin(x[0]) && fin(x[1]); }), lost = n - ok.length, a = ok[0][0], b = ok[ok.length - 1][0], g = [], i; if (ok.length < 2 || !(b > a)) { r.error = 'The times of this record do not rise'; return r; }
        for (i = 1; i < ok.length; i++) if (!(ok[i][0] > ok[i - 1][0])) { r.error = 'Reading ' + (i + 1) + ': the time is not later than the one above it'; return r; }
        ok.forEach(function (x) { var k = Math.min(NR - 1, Math.floor((x[0] - a) / (b - a) * NR)); (g[k] = g[k] || []).push(x); }); var mean = function (l, c) { var v = l.map(function (x) { return x[c]; }).filter(fin); return v.length ? +(v.reduce(function (s, q) { return s + q; }, 0) / v.length).toPrecision(9) : null; };
        r.rows = g.filter(Boolean).map(function (l) { return ok[0].map(function (q, c) { return mean(l, c); }); }); r.bad = []; r.notes.push((G.WTS_fmtNum ? G.WTS_fmtNum(ok.length, 0, 0) : ok.length) + ' readings averaged into ' + r.rows.length + (lost ? '; ' + lost + ' without a number were left out' : '')); return r;
    }
    var COL_T = { name: 'Time', cat: 'timeMin', names: ['time', 'elapsed', 'elapsed time', 't', 'min', 'minutes', 'dt', 'clock'] };
    function cols() { return str('lr_mode') === 'flow' ? [COL_T, str('lr_leak') === 'liquid' ? { name: 'Collected', cat: 'volumeSmall', names: ['volume', 'vol', 'v', 'cumulative', 'total'] } : { name: 'Collected', cat: 'volumeFt3', names: ['volume', 'vol', 'v', 'cumulative', 'total'] }] : [COL_T, { name: 'Pressure', cat: 'pressureG', names: ['p', 'press', 'whp', 'thp', 'pressure'] }, { name: 'Temperature', cat: 'temperature', names: ['temp', 'wht', 'temperature'] }]; }

    // ── take the volume from the schematic or from Nodal Analysis ─────
    function pick(o) {                               // a box: lists to choose from, a line that says what comes, Take / Cancel
        var ov = D.createElement('div'), back = D.activeElement; ov.className = 'wts-take-ov rp-skip'; ov.setAttribute('data-rp-nosnap', ''); ov.setAttribute('data-no-persist', '');
        ov.innerHTML = '<div class="wts-take" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '"><h3 class="wts-take-h">' + esc(o.title) + '</h3><div class="lr-pick"></div><div class="wts-take-f"><button type="button" class="wts-b" data-x>Cancel</button><button type="button" class="wts-b wts-b--main" data-go>Take the volume</button></div></div>'; D.body.appendChild(ov);
        var host = ov.querySelector('.lr-pick'), go = ov.querySelector('[data-go]'), S = {}, plan = null; function close() { ov.remove(); if (back && back.focus && back.isConnected !== false) back.focus({ preventScroll: true }); }
        function paint() {
            var L = o.lists(S), h = ''; L.forEach(function (l) { if (!l.opts.some(function (x) { return x[0] === S[l.id]; })) S[l.id] = l.opts.length ? l.opts[0][0] : ''; h += '<label style="display:grid;grid-template-columns:64px minmax(0,1fr);gap:8px;align-items:center;margin:0 0 8px">' + esc(l.label) + '<select data-l="' + l.id + '" style="min-width:0;min-height:32px;padding:4px 6px;font:inherit;font-size:12.5px;background:var(--bg0);color:var(--text);border:1px solid var(--border);border-radius:6px">' + l.opts.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === S[l.id] ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('') + '</select></label>'; });
            plan = o.make(S); go.disabled = !plan.ok; host.innerHTML = h + '<div role="status" style="font-size:13px;line-height:1.45;' + (plan.ok ? '' : 'color:var(--red)') + '">' + esc(plan.text) + '</div>' + (plan.said || []).map(function (t) { return '<div style="font-size:12px;line-height:1.4;color:var(--yellow);margin-top:4px">⚠ ' + esc(t) + '</div>'; }).join('');
        }
        host.addEventListener('change', function (e) { var k = e.target.getAttribute('data-l'); e.stopPropagation(); S[k] = e.target.value; paint(); var n = host.querySelector('[data-l="' + k + '"]'); if (n) n.focus(); });
        ov.addEventListener('click', function (e) { var t = e.target; if (t.hasAttribute && t.hasAttribute('data-x')) close(); else if (t.hasAttribute && t.hasAttribute('data-go') && plan && plan.ok) { close(); o.take(plan); } }); ov.addEventListener('pointerdown', function (e) { if (e.target === ov) close(); });
        ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; } if (e.key !== 'Tab') return; var a = [].filter.call(ov.querySelectorAll('select,button'), function (x) { return !x.disabled; }), n = a.indexOf(D.activeElement); if (n === (e.shiftKey ? 0 : a.length - 1)) { e.preventDefault(); a[e.shiftKey ? a.length - 1 : 0].focus(); } });
        paint(); (host.querySelector('select') || go).focus({ preventScroll: true });
    }
    function r3(v) { return Math.round(v * 1000) / 1000; } function r4(v) { return Math.round(v * 1e4) / 1e4; }
    function depth(v) { return show(v, 'length', 'ft', v >= 10000 ? 5 : 4); }
    // pieces down to a depth. pipes [{from, to, id_in, od_in}]; outer: the casing for the space between → rows of the table | {gap}
    function pieces(pipes, outer, to) {
        var out = [], cover = 0, gap = null, add = function (g) { var l = out[out.length - 1]; if (l && l.kind === g.kind && Math.abs(l.id - g.id) < 5e-4 && Math.abs((l.od || 0) - (g.od || 0)) < 5e-4 && Math.abs(l.bot - g.top) < 0.01) l.bot = g.bot; else out.push(g); };
        pipes.forEach(function (p) {
            var a = Math.max(0, p.from), b = Math.min(p.to, to); if (!(b > a)) return; if (!outer) { if (a - cover > 0.05) gap = gap || [cover, a]; cover = b; add({ kind: 'in', id: p.id_in, wall: p.od_in > p.id_in ? (p.od_in - p.id_in) / 2 : null, top: a, bot: b }); return; }
            outer.forEach(function (c) { var x = Math.max(a, c.from), y = Math.min(b, c.to); if (!(y > x)) return; if (x - cover > 0.05) gap = gap || [cover, x]; cover = y; add({ kind: 'ann', id: c.id_in, wall: c.od_in > c.id_in ? (c.od_in - c.id_in) / 2 : null, od: p.od_in, iwall: p.od_in > p.id_in ? (p.od_in - p.id_in) / 2 : null, top: x, bot: y }); });
        }); if (to - cover > 0.05) gap = gap || [cover, to]; return { rows: out, gap: gap };
    }
    function made(z, B, H, said, from) {             // → {ok, text, vals}
        if (z.gap) return { ok: false, text: 'Nothing can be taken: the pipe between ' + depth(z.gap[0]) + ' and ' + depth(z.gap[1]) + ' has no known size there.', said: said }; if (z.rows.some(function (g) { return !(g.id > 0) || (g.kind === 'ann' && !(g.od > 0 && g.od < g.id)); })) return { ok: false, text: 'Nothing can be taken: a size is missing in the drawing.', said: said };
        if (z.rows.length > NS) return { ok: false, text: 'This volume has ' + z.rows.length + ' pieces, the table holds ' + NS + '.', said: said };
        var V = G.WTS_leak.volume({ mode: 'sizes', rows: z.rows.map(function (g) { return { kind: g.kind, id: g.id, od: g.od, top: g.top, bot: g.bot }; }) }), T = G.WTS_tubulars, v = blankSizes(); if (!V.ok) return { ok: false, text: V.errors[0].text, said: said };
        z.rows.forEach(function (g, k) { var n = k + 1, m = T ? T.all().filter(function (t) { return t.type !== 'liner' && Math.abs(t.id - g.id) < 5e-4 && g.wall && Math.abs((t.od - t.id) / 2 - g.wall) < 5e-4; })[0] : null; v['lr_s_k_' + n] = g.kind; v['lr_s_tub_' + n] = m ? m.key : ''; v['lr_s_w_' + n] = g.wall ? r4(g.wall) : ''; v['lr_s_iw_' + n] = g.iwall ? r4(g.iwall) : ''; v['lr_s_id_' + n] = r4(g.id); v['lr_s_od_' + n] = g.kind === 'ann' ? r4(g.od) : ''; v['lr_s_top_' + n] = r3(g.top); v['lr_s_bot_' + n] = r3(g.bot); });
        v.lr_vm = 'sizes'; v.lr_H = fin(H) ? r3(H) : ''; if (B.what) v.lr_what = B.what; v.lr_name = String(B.name + ', ' + depth(B.md)).slice(0, 60);
        return { ok: true, vals: v, said: said.concat(fin(H) ? [] : ['No survey there: the height of the gas column stays empty. Enter it on Volume when gas fills the volume.']), text: z.rows.length + (z.rows.length === 1 ? ' piece, ' : ' pieces, ') + show(V.V, 'volumeFt3', 'ft³', 4) + ' down to ' + depth(B.md) + (fin(H) ? ', true vertical ' + depth(H) : '') + '. The extra volume of tree and hose stays as it is on the page.', from: from };
    }
    function put(p) { write('Volume taken from the ' + p.from, p.vals, 'The volume stands there already'); tab('volume'); }
    var SYM = { sssv: 'sssv', sssv_wr: 'sssv', injv: 'other', tester: 'other', lubricator: 'other', sstt: 'other', plug: 'plug', bridgeplug: 'plug' };
    function schemModel() { try { return G.WTS_schem && G.WTS_schem.store ? G.WTS_schem.store.read() : null; } catch (e) { return null; } }
    function schemPath(M, flow) { return G.WTS_schem_take.path(M, { flow: flow || null }); }
    function barriers(M, P, flow) {
        var S = G.WTS_schem, d = S.depths(M, null), R = S.flowRuns(M, { flow: flow }), on = {}, l = [], add = function (b) { if (!l.some(function (x) { return x.packer === b.packer && x.name === b.name && Math.abs(x.md - b.md) < 0.01; })) l.push(b); }; if (R.ok) R.runs.forEach(function (r) { on[r.sid] = 1; }); if (flow && flow !== 'host') on[flow] = 1;
        M.strings.forEach(function (s) { if (on[s.id]) s.rows.forEach(function (r, j) { var y = S.kindInfo(r.kind, s.role).sym || r.kind; if (SYM[y]) add({ md: d.byString[s.id].rows[j].top, name: String(r.name || S.kindInfo(r.kind, s.role).name || 'Valve').slice(0, 40), what: SYM[y] }); }); });
        P.closed.forEach(function (c) { if (!c.inner || (flow && flow !== 'host')) add({ md: c.md, name: c.name, what: 'other' }); }); P.packers.forEach(function (c) { add({ md: c.md, name: c.name, what: 'packer', packer: true }); }); return l.sort(function (a, b) { return a.md - b.md; });
    }
    function takeSchem() {
        var M = schemModel(), P, FL = null; if (!M) { G.WTS_ui.done('There is no well schematic for this well'); return; } P = schemPath(M, null); if (!P.ok && P.code === 'ASK_FLOW') { FL = P.choices.map(function (c) { return [c.flow, c.text]; }); P = schemPath(M, FL[0][0]); } if (!P.ok) { G.WTS_ui.done('Nothing was taken. ' + P.text); return; }
        pick({ title: 'Volume from the Well Schematic', take: put, lists: function (S) {
            if (FL && !S.flow) S.flow = FL[0][0]; P = schemPath(M, S.flow || null); var L = FL ? [{ id: 'flow', label: 'Flow path', opts: FL }] : [], B = P.ok ? barriers(M, P, S.flow || null) : []; S.B = B; if (P.ok) L.push({ id: 'b', label: 'Barrier', opts: B.map(function (b, i) { return [String(i), b.name + ', ' + depth(b.md) + (b.packer ? ' (annulus above it)' : ' (volume above it)')]; }) }); return L;
        }, make: function (S) {
            if (!P.ok) return { ok: false, text: P.text }; var b = S.B[+S.b]; if (!b) return { ok: false, text: 'The drawing holds no valve, plug or packer in this string.', said: P.said }; var inner = S.flow && S.flow !== 'host', z, t = inner ? G.WTS_schem_take.through(P) : { ok: true, rows: P.tubing }; if (!t.ok) return { ok: false, text: t.text };
            z = b.packer ? pieces(P.tubing, P.casing, b.md) : pieces(inner ? t.rows.map(function (g) { return { from: g.from, to: g.to, id_in: g.id_in, od_in: null }; }) : t.rows, null, b.md); var H = null; if (P.tvdAt) { H = P.tvdAt(b.md); if (!fin(H)) H = null; } return made(z, b, H, P.said, 'Well Schematic'); } });
    }
    function takeNodal() {
        var M = null; try { M = G.WTS_wp_model.read(); } catch (e) { M = null; } var w = M && M.well, S0 = w && Array.isArray(w.strings) ? w.strings : [], inn = G.WTS_wp_well && G.WTS_wp_well.innerTubing ? G.WTS_wp_well.innerTubing(S0) : [], seg = function (kind) { return S0.filter(function (s, i) { return s.kind === kind && inn.indexOf(i) < 0 && s.id > 0 && s.botMd > (s.topMd || 0); }).map(function (s) { return { from: +s.topMd || 0, to: +s.botMd, id_in: +s.id, od_in: +s.od }; }).sort(function (a, b) { return a.from - b.from; }); }, T = seg('tubing'), C = seg('casing').concat(seg('liner')), pk = M && M.integrity && M.integrity.packer && +M.integrity.packer.md > 0 ? +M.integrity.packer.md : null;
        if (!T.length) { G.WTS_ui.done('Nodal Analysis has no tubing for this well'); return; } var end = Math.max.apply(null, T.map(function (t) { return t.to; })), said = ['Nodal Analysis knows no valves and plugs: choose the depth on Volume when the barrier stands higher.'];
        var cut = []; C.forEach(function (c) { cut.push(c.from, c.to); }); cut = cut.sort(function (a, b) { return a - b; }).filter(function (x, i, a) { return !i || x > a[i - 1]; }); var cas = []; for (var i = 0; i + 1 < cut.length; i++) { var m = (cut[i] + cut[i + 1]) / 2, best = null; C.forEach(function (c) { if (c.from <= m && c.to >= m && (!best || c.id_in < best.id_in)) best = c; }); if (best) cas.push({ from: cut[i], to: cut[i + 1], id_in: best.id_in, od_in: best.od_in }); }
        var tvd = null; try { if (G.WTS_welldepth && w.survey && w.survey.length) { var p = w.survey[0].length > 2 && w.survey.every(function (r) { return r.length > 2; }) ? G.WTS_welldepth.survey(w.survey) : G.WTS_welldepth.pairs(w.survey, 0.1); tvd = p.ok ? function (md) { var a = G.WTS_welldepth.at(p, md); return a.ok ? a.tvd : null; } : null; } } catch (e) { tvd = null; }
        pick({ title: 'Volume from Nodal Analysis', take: put, lists: function () { return [{ id: 'b', label: 'Volume', opts: [['in', 'Inside the tubing, to its end at ' + depth(end)]].concat(cas.length ? [['ann', 'Annulus, to ' + (pk ? 'the packer at ' : 'the end of the tubing at ') + depth(pk || end)]] : []) }]; },
            make: function (S) { var ann = S.b === 'ann', to = ann ? pk || end : end; return made(ann ? pieces(T, cas, to) : pieces(T, null, to), { md: to, name: ann ? 'Annulus' : 'Tubing', what: ann ? 'annulus' : '' }, tvd ? tvd(to) : null, said, 'well model of Nodal Analysis'); } });
    }
    // the gas column of the volume that is entered, by the survey of Well Depths → {H, ft} | {why}
    var DEEP = null;
    function column() {
        var k = null, l = null, P; try { k = G.localStorage.getItem('wts_page_welldepth'); } catch (e) { k = null; }      // worked out from what is stored for this well: the page itself may still hold the survey of another one
        if (k && (!DEEP || DEEP.k !== k)) { if (typeof G.WTS_workOut === 'function' && G.WTS_workOut('welldepth')) l = G.WTS_welldepth_page.last(); DEEP = { k: k, P: l && !l.example && l.P && l.P.ok ? l.P : null }; } P = k && DEEP ? DEEP.P : null; var top = Infinity, bot = -Infinity, level = NaN; if (!P) return { why: 'No depths worked out there yet' };
        canon(function () { sizes().forEach(function (r) { var a = parseFloat(r.top), b = parseFloat(r.bot); if (a < top) top = a; if (b > bot) bot = b; }); level = str('lr_fill') === 'cap' ? parseFloat(str('lr_capmd')) : NaN; }); if (str('lr_fill') === 'liquid') return { why: 'The volume is full of liquid: no gas column' };
        if (str('lr_fill') === 'cap') { if (!(level > 0)) return { why: 'Enter the depth of the liquid level first' }; bot = level; } if (!(bot > top) || str('lr_vm') === 'typed') return { why: 'Enter the pipes of the volume first' };
        var a = G.WTS_welldepth.at(P, top), b = G.WTS_welldepth.at(P, bot); if (!a.ok || !b.ok) return { why: 'The survey there does not cover this volume' }; return b.tvd > a.tvd ? { H: r3(b.tvd - a.tvd) } : { why: 'The survey there does not cover this volume' };
    }
    if (G.WTS_takeFrom && G.WTS_takeFrom.register) {
        G.WTS_takeFrom.register({ id: 'leakrate_schem', label: 'Well Schematic', hint: 'volume above a valve, plug or packer', to: [KEY], ready: function () { return schemModel() ? { ok: true } : { ok: false, why: 'No schematic for this well yet' }; }, run: takeSchem });
        G.WTS_takeFrom.register({ id: 'leakrate_nodal', label: 'Nodal Analysis', hint: 'tubing or annulus volume', to: [KEY], ready: function () { var M = null; try { M = G.WTS_wp_model.read(); } catch (e) { M = null; } return M && M.well && (M.well.strings || []).some(function (s) { return s.kind === 'tubing' && s.id > 0; }) ? { ok: true } : { ok: false, why: 'No tubing entered there yet' }; }, run: takeNodal });
        // 6.8: only the true vertical height of the gas column, for a volume whose pipes were typed
        G.WTS_takeFrom.register({ id: 'leakrate_depths', label: 'Well Depths', hint: 'height of the gas column', to: [KEY], ready: function () { var c = column(); return c.why ? { ok: false, why: c.why } : { ok: true }; }, rows: function () { return [G.WTS_pageKit.row('lr_H', column().H)]; }, done: function (n) { if (n > 0) tab('volume'); } });
    }

    // ── the form of the page (WTS_pageKit) ────────────────────────────
    var RULES = { lr_psrc: ['Pressure on the other side', 0, 20000, 'psig', { blank: true }], lr_T: ['Mean temperature', 20, 400, '°F', { blank: true }], lr_dT: ['Unseen temperature change', 0, 50, '°F', { blank: true }], lr_step: ['Gauge resolution', 0.0001, 100, 'psi'], lr_pm: ['Pressure at the meter', -14, 5000, 'psig'], lr_tm: ['Temperature at the meter', -20, 300, '°F'], lr_mstep: ['Smallest step of the meter', 0, 1000, 'ft³'], lr_mstepl: ['Smallest step of the measure', 0, 1000, 'gal'], lr_um: ['Meter error', 0, 50, '%'],
        lr_bn: ['Number of bubbles', 0, 100000, '', { blank: true }], lr_bt: ['Time of the count', 0, 1440, 'min', { above: true, blank: true }], lr_bv: ['Volume in the glass', 0, 10000, 'ml', { above: true, blank: true }], lr_bk: ['Bubbles in the glass', 1, 100000, '', { blank: true }], lr_bd: ['Diameter of a bubble', 0.5, 50, 'mm', { blank: true }], lr_bh: ['Bore of the hose', 0.02, 2, 'in', { blank: true }],
        lr_lim_v: ['Own limit', 0, Infinity, '', { above: true, blank: true }], lr_det: ['Leak that may stay hidden', 0, Infinity, '', { above: true, blank: true }], lr_sg: ['Gas gravity', 0.55, 1.5], lr_co2: ['CO2', 0, 80, 'mol %'], lr_h2s: ['H2S', 0, 80, 'mol %'], lr_n2: ['N2', 0, 80, 'mol %'], lr_uV: ['Volume known within', 0, 50, '%'], lr_ucap: ['Gas volume known within', 0, 100, '%'], lr_fp1: ['High side pressure', 0, 20000, 'psig', { blank: true }], lr_fp2: ['Low side pressure', 0, 20000, 'psig', { blank: true }],
        lr_from: ['Use readings from', 0, Infinity, 'min', { blank: true }], lr_to: ['Use readings to', 0, Infinity, 'min', { blank: true }], lr_V: ['Closed volume', 0, 50000, 'ft³', { above: true, blank: true }], lr_Vx: ['Extra volume', 0, 50000, 'ft³', { blank: true }], lr_H: ['Height of the gas column', 0, 40000, 'ft', { blank: true }], lr_cap: ['Gas volume at the start', 0, 50000, 'ft³', { above: true, blank: true }], lr_capmd: ['Depth of the liquid level', 0, 50000, 'ft', { blank: true }], lr_c: ['Compressibility', 1e-7, 1e-2, '1/psi', { blank: true }], lr_al: ['Thermal expansion', 1e-5, 0.01, '1/°F', { blank: true }],
        lr_dVp: ['Volume pumped', 0, 10000, 'gal', { above: true, blank: true }], lr_dpp: ['Rise of pressure', 0, 20000, 'psi', { above: true, blank: true }], lr_dp0: ['Starting pressure', 0, 20000, 'psig', { blank: true }], lr_pl_p: ['Start pressure', 0, 20000, 'psig', { blank: true }], lr_pl_T: ['Temperature', 20, 400, '°F', { blank: true }], lr_pl_f: ['Error allowed', 5, 50, '%'] };
    function rules(e) {
        var m = /^lr_(t|p|f|vg|vl)_(\d+)$/.exec(e.id); if (m) return m[1] === 't' ? ['Time of reading ' + m[2], 0, Infinity, 'min', { blank: true }] : m[1] === 'p' ? ['Pressure of reading ' + m[2], -14, 20000, 'psig', { blank: true }] : m[1] === 'f' ? ['Temperature of reading ' + m[2], 20, 400, '°F', { blank: true }] : ['Collected at reading ' + m[2], 0, Infinity, '', { blank: true }];
        m = /^lr_s_(id|od|top|bot)_(\d+)$/.exec(e.id); if (m) return m[1] === 'id' || m[1] === 'od' ? [{ id: 'Inside diameter', od: 'Inner pipe OD' }[m[1]] + ' of row ' + m[2], 0, 40, 'in', { above: true, blank: true }] : [{ top: 'Top', bot: 'Bottom' }[m[1]] + ' of row ' + m[2], 0, 50000, 'ft', { blank: true }]; return RULES[e.id];
    }
    // fields that belong to another way of testing, another filling or another limit are not on the page (and not in the report); their values stay
    function forms(F) {
        var m = str('lr_mode') || 'press', P = m === 'press', f = str('lr_fill'), gas = str('lr_leak') !== 'liquid', lim = str('lr_lim'), own = lim === 'own', zero = lim === 'zero' || lim === 'us_ssv', typed = str('lr_vm') === 'typed', out = str('lr_dir') === 'out' && P, see = {
            lr_dir: P, lr_step: P, lr_pm: !P, lr_tm: !P, lr_mstep: m === 'flow' && gas, lr_mstepl: m === 'flow' && !gas, lr_um: !P, lr_bn: m === 'bubble', lr_bt: m === 'bubble', lr_bv: m === 'bubble', lr_bk: m === 'bubble', lr_bd: m === 'bubble', lr_bh: m === 'bubble', lr_from: m !== 'bubble', lr_to: m !== 'bubble', lr_lim_v: own, lr_lim_src: own, lr_lim_u: own || zero, lr_det: zero, lr_uV: P, lr_ucap: P && f === 'cap',
            lr_V: typed, lr_Vx: !typed, lr_H: f !== 'liquid', lr_cap: f === 'cap', lr_capmd: f === 'cap' && !typed, lr_c: str('lr_liq') === 'other', lr_al: str('lr_liq') === 'other', lr_dVp: P && f === 'liquid', lr_dpp: P && f === 'liquid', lr_dp0: P && f === 'liquid' };
        Object.keys(see).forEach(function (id) { var e = $(id), g = e && e.closest('.fg-item'); if (g) g.style.display = see[id] ? '' : 'none'; });
        var root = $('lr_root'), column = function (c, on) { each(root.querySelectorAll(c), function (e) { e.style.display = on ? '' : 'none'; if (on) e.removeAttribute('data-rp-off'); else e.setAttribute('data-rp-off', ''); }); }; column('.lr-m-p', P); column('.lr-m-g', m === 'flow' && gas); column('.lr-m-l', m === 'flow' && !gas);
        var c = $('lr_rows'), t = $('lr_pipes'); if (c) c.closest('.card').style.display = m === 'bubble' ? 'none' : ''; if (t) t.closest('.card').style.display = typed ? 'none' : ''; var l = $('lr_liq'); if (l) l.closest('.card').style.display = !f || f === 'gas' ? 'none' : '';
        each(root.querySelectorAll('.pgk-box'), function (b) { var h = null, some = false; each(b.children, function (x) { if (x.matches('.fg-head')) { if (h) h.style.display = some ? '' : 'none'; h = x; some = false; } else if (x.matches('.fg')) { var any = [].some.call(x.children, function (y) { return y.style.display !== 'none'; }); x.style.display = any ? '' : 'none'; some = some || any; } }); if (h) h.style.display = some ? '' : 'none'; });
        var S = { lr_psrc: out ? 'Low side pressure' : 'High side pressure', lr_fill: P ? 'Volume filled with' : 'Before the meter' }; Object.keys(S).forEach(function (id) { var e = $(id), y = e && e.closest('.fg-item') && e.closest('.fg-item').querySelector('label'); if (y) y.setAttribute('data-short', S[id]); });
        var s = $('lr_lim'), keep = s && s.value; if (s && s.__what !== str('lr_what')) { s.__what = str('lr_what'); s.innerHTML = limitOpts().map(function (o) { return '<option value="' + o[0] + '">' + esc(o[1]) + '</option>'; }).join(''); s.value = keep; }
        for (var k = 1; k <= NS; k++) { var od = $('lr_s_od_' + k), an = str('lr_s_k_' + k) === 'ann'; if (od) { od.tabIndex = an ? 0 : -1; od.style.visibility = an ? '' : 'hidden'; } }
    }
    function lastRow() { for (var k = NR; k > 0; k--) if (['t', 'p', 'f', 'vg', 'vl'].some(function (x) { return str('lr_' + x + '_' + k) !== ''; })) return k; return 0; }
    // the table shows what is filled, one free row after it and at least six
    function rowsNow() { var n = Math.min(NR, Math.max(6, lastRow() + 1)), t = $('lr_rows'); if (t) each(t.tBodies[0].rows, function (r, i) { if (i < n) r.classList.remove('wts-row-off'); }); }
    function str2(id) { var e = $(id), u = U(); return e ? (u && u.displayValue ? u.displayValue(e) : String(e.value)) || '0' : ''; }
    function after(F) {
        if (G.WTS_gridPaste) G.WTS_gridPaste.notes(F); forms(F); rowsNow(); var P = G.WTS_gridPaste, r = LAST; if (P) { P.lists(F.root, { lr_name: 104, lr_lim: 60, lr_lim_src: 60 }); P.closed('lr_sg', 'gravity ' + str2('lr_sg') + ', volume ± ' + str2('lr_uV') + ' %'); P.closed('lr_fp2', (r && r.full && r.full.ok ? sig(cv(r.full.p1, 'pressureG'), 4) : 'as tested') + ' to ' + str2('lr_fp2') + ' ' + lab('pressureG', 'psig')); P.wrong(F); }
        each(F.root.querySelectorAll('#lr_res .val-error li'), function (l) { l.classList.toggle('is-go', !!l.getAttribute('data-k')); });
        var e = $('lr_exline'); if (e) e.style.display = r && r.example ? '' : 'none';
    }
    var VW = { ok: 'below the limit', bad: 'above the limit' };
    function answers() {
        var r = LAST, st = r && r.example ? 'ex' : null, no = { label: '', value: '—' }; if (!r) return []; W = G.WTS_leak.words(FMT());
        if (!r.ok) { var P = r.plan; if (r.errors.length || !P || !P.ok) return [{ label: 'Leak rate', value: '—', open: 'test' }, { label: 'Limit', value: r.limit || str('lr_lim') ? short() : '—', open: 'test' }, { label: 'Verdict', value: '—', open: 'test' }, { label: 'Closed volume', value: r.vol && r.vol.ok ? show(r.vol.V, 'volumeFt3', 'ft³', 3) : '—', open: 'volume' }];
            return [{ label: 'Change at limit', value: W.p(Math.abs(P.rise)) + '/min', open: 'plan', st: P.codes.length ? 'warn' : null, title: 'Pressure change a minute with a leak at the limit' }, { label: 'Shortest time', value: W.min(P.tNeed), open: 'plan', title: 'Shortest useful time of the test' }, { label: 'After 30 min', value: P.at[1].full ? 'other side reached' : psig(P.at[1].p), open: 'plan', title: 'Pressure after 30 min with a leak at the limit' }, { label: 'Closed volume', value: show(P.V, 'volumeFt3', 'ft³', 3), open: 'volume' }]; }
        var v = r.verdict, w = v.code === 'V-5' && v.st === 'bad' ? 'a leak is seen' : v.code === 'V-5' && v.st === 'ok' ? 'no leak seen' : v.st ? VW[v.st] || { 'V-2': 'too close to call', 'V-3': 'no pass yet', 'V-5': 'no pass yet' }[v.code] || 'no verdict' : 'no limit chosen';
        var lk = pmRate(r.q, r.U, r.gas), cut = lk.lastIndexOf(' '); return [{ label: 'Leak rate (' + lk.slice(cut + 1) + ')', value: lk.slice(0, cut), open: 'test', st: st, title: 'Leak rate with its uncertainty, 95 %' + (st ? '. Example, not in the report' : '') }, { label: 'Limit', value: short(), open: 'test', st: st, title: 'The limit you chose: ' + limitText(r.limit) }, { label: 'Verdict', value: w, st: st || v.st || null, open: 'test', at: '.pgk-say .pgk-l', title: v.text || 'Choose a limit' }]
            .concat(r.mode === 'press' ? [{ label: 'Temp. alone', value: fin(r.dTstar) ? (r.dTstar >= 0 ? '+' : '−') + show(Math.abs(r.dTstar), 'tempDelta', '°F', 3) : r.tNoSide > 0 ? 'over ' + show(200, 'tempDelta', '°F') : 'over −' + show(60, 'tempDelta', '°F'), st: st, open: 'test', title: 'Could a temperature change explain it? This change alone, without any leak, gives the last pressure' }] : [{ label: 'At most', value: W.rate(r.atMost, r.gas, true), st: st, open: 'test' }]);
        function short() { var k = str('lr_lim'), l = r.limit || (k && str('lr_leak') ? G.WTS_leak.limitOf(r.input.lim, r.input.leak) : null); return !l ? k ? 'chosen' : 'none chosen' : l.err ? '—' : l.zero ? 'no leak' : metric() && l.key !== 'own' && l.u === 'scf/min' && l.q ? W.rate(l.q, true) : sig(l.v, 4) + ' ' + l.u; }
    }
    var W_IN = { test: '600px', volume: '600px', plan: '340px' };
    function wide(t, F) { var io = F.out && F.out.parentNode; if (io && io.style) { io.style.setProperty('--wts-in', W_IN[t]); var sd = F.root.querySelector('.lr-side'); if (sd) sd.classList.toggle('is-shut', t !== 'test'); if (G.WTS_ui && G.WTS_ui.refit) G.WTS_ui.refit(); } }
    var FORM = {
        live: [['calcLeakRate', 'lr_res']], tabs: [{ id: 'test', label: 'Test' }, { id: 'volume', label: 'Volume' }, { id: 'plan', label: 'Plan the test' }], start: 'test', width: W_IN.test, out: '380px', onTab: wide, answers: answers, rules: rules, after: after,
        left: [{ tab: 'test', head: 'Test', cols: 2, ids: ['lr_what', 'lr_name', 'lr_mode', 'lr_dir', 'lr_fill', 'lr_leak'] }, { tab: 'test', head: 'Pressure and temperature', cols: 2, ids: ['lr_psrc', 'lr_T', 'lr_dT', 'lr_step'] }, { tab: 'test', head: 'Meter', cols: 2, ids: ['lr_pm', 'lr_tm', 'lr_mstep', 'lr_mstepl', 'lr_um'] }, { tab: 'test', head: 'Bubbles', cols: 2, ids: ['lr_bn', 'lr_bt', 'lr_bv', 'lr_bk', 'lr_bd', 'lr_bh'] }, { tab: 'test', head: 'Limit', cols: 2, ids: ['lr_lim', 'lr_lim_v', 'lr_det', 'lr_lim_u', 'lr_lim_src'] },
            { tab: 'test', card: 'Readings', add: 'Reading' }, { tab: 'test', fold: 'Gas and errors', key: 'gas', cols: 2, box: true, ids: ['lr_sg', 'lr_co2', 'lr_h2s', 'lr_n2', 'lr_uV', 'lr_ucap'] }, { tab: 'test', fold: 'At full pressure', key: 'full', cols: 2, ids: ['lr_fp1', 'lr_fp2'] },
            { tab: 'volume', head: 'Closed volume', cols: 2, ids: ['lr_vm', 'lr_V', 'lr_Vx', 'lr_H', 'lr_cap', 'lr_capmd'], box: true }, { tab: 'volume', card: 'Pipes of the volume', add: 'Pipe' }, { tab: 'volume', card: 'Liquid in the volume', cols: true }, { tab: 'plan', head: 'Before the test', ids: ['lr_pl_p', 'lr_pl_T', 'lr_pl_f'], box: true }],
        short: { lr_what: 'Barrier', lr_name: 'Name, position', lr_leak: 'What leaks', lr_psrc: 'High side pressure', lr_T: 'Mean temperature', lr_dT: 'Unseen temp. change', lr_step: 'Gauge resolution', lr_pm: 'Pressure there', lr_tm: 'Temperature there', lr_mstep: 'Smallest step', lr_mstepl: 'Smallest step', lr_bn: 'Counted', lr_bt: 'In a time of', lr_bv: 'Caught in a glass', lr_bk: 'Bubbles in it', lr_bd: 'Or its diameter', lr_bh: 'Or bore of the hose', lr_lim_u: 'Unit', lr_lim_src: 'Source', lr_det: 'May stay hidden', lr_sg: 'Gas gravity', lr_uV: 'Volume within', lr_ucap: 'Gas volume within', lr_fp1: 'High side', lr_fp2: 'Low side', lr_from: 'Use from', lr_to: 'to',
            lr_vm: 'Volume is', lr_Vx: 'Extra: tree, hose', lr_H: 'Gas column, true vertical', lr_cap: 'Gas at the start', lr_capmd: 'Or liquid level, MD', lr_dVp: 'Pumped before the test', lr_dpp: 'for a rise of', lr_dp0: 'starting from', lr_pl_p: 'Start pressure', lr_pl_f: 'Error allowed' },
        right: { test: ['Leak Rate', 'Without Any Leak', { box: '.lr-chart', wide: true }, 'Parts of the', 'At Full Pressure', { box: 'Readings', wide: true }, { box: 'Method and limits', wide: true }], volume: ['Closed Volume'], plan: ['Test Plan'] },
        bar: { id: 'lr', take: true, imp: function () { return [{ label: 'Paste a table…', hint: 'time, pressure, temperature', run: function () { if (PASTE) { tab('test'); PASTE.open(); } } }, { label: 'From a file…', hint: '.csv, .txt', run: function () { if (PASTE) { tab('test'); PASTE.open(true); } } }]; },
            more: function () { return [{ label: 'Fill in the example', hint: 'safety valve, gas above it', run: example }, { label: 'Clear the readings', why: lastRow() ? null : 'No reading is entered', run: function () { var v = {}; rowIds().forEach(function (id) { v[id] = ''; }); write('The readings are cleared.', v, 'There is no reading'); } }]; } }
    };
    var CSS = '.main:is([data-w=xl],[data-w=l]) #lr_root .wts-in{display:flex;flex-wrap:wrap;align-items:flex-start;gap:0 10px}.main:is([data-w=xl],[data-w=l]) #lr_root .wts-in>.card{flex:1 1 100%;min-width:0;box-sizing:border-box}.main:is([data-w=xl],[data-w=l]) #lr_root .wts-in>.pgk-box[data-wts-pane=test]:not(.wts-pane-off){flex:1 1 318px}.main:is([data-w=xl],[data-w=l]) #lr_root .wts-in>.lr-side{flex:0 1 262px;min-width:0}.main:is([data-w=xl],[data-w=l]) #lr_root .wts-in>.wts-pane-off{order:99}.main:is([data-w=xl],[data-w=l]) #lr_root .lr-side.is-shut{order:98;flex-basis:100%}' +
        '#lr_root .lr-r .pgk-scroll{max-height:var(--lr-h,none);overflow:auto}#lr_root .lr-r .fg.wts-line{grid-template-columns:1fr 1fr;gap:0 8px;--wts-fw:46px;--wts-uw:30px}#lr_rows td:first-child,#lr_rows th:first-child{width:20px;color:var(--text2)}@media (pointer:fine){#lr_rows input{padding:4px 5px}}#lr_pipes{min-width:530px}#lr_pipes :is(td,th):nth-child(1){width:88px}#lr_pipes :is(td,th):nth-child(2){width:170px}#lr_root .fg-item>input[type=text]{min-width:0;width:100%}#lr_root .lr-wait{line-height:1.5;max-width:80ch}#lr_root .lr-side>.pgk-box{padding-top:0;margin-bottom:0}#lr_root .lr-side>.pgk-box>.wts-fold:first-child{margin-top:0;border-top:0}#lr_root .lr-chart{padding:6px 8px}#lr_root .lr-chart .chart-wrap{padding:0;border:0;margin:0}' +
        '@media (pointer:coarse){#lr_root .lr-r .fg.wts-line{grid-template-columns:1fr;--wts-fw:84px}#lr_pipes{min-width:620px}#lr_pipes :is(td,th):nth-child(1){width:112px}#lr_pipes :is(td,th):nth-child(2){width:190px}}';
    function css() { if (!D || !D.head || $('lr_css')) return; var s = D.createElement('style'); s.id = 'lr_css'; s.textContent = CSS; D.head.appendChild(s); }
    // the table of readings takes the height that is left beside the fields and slides in its own box
    function height() { var F = frame(), c = F && F.root.querySelector('.lr-side'), s = c && c.querySelector('.pgk-scroll'); if (!s || !s.offsetHeight || !G.WTS_ui.room) return; var beside = F.out.getBoundingClientRect().top < c.getBoundingClientRect().bottom, room = G.WTS_ui.room(); F.root.style.setProperty('--lr-h', beside ? Math.max(170, room - (c.offsetHeight - s.offsetHeight)) + 'px' : '420px'); }
    function mount(root) {
        var K = G.WTS_pageKit, P = G.WTS_gridPaste; if (!K || !root) return; css(); each(['lr_rows', 'lr_pipes'], function (id) { $(id).setAttribute('data-no-stack', ''); }); K.pasteGrid($('lr_pipes'), { what: 'pipes', along: true });
        if (P) root.insertAdjacentHTML('beforeend', P.box('lr', 'Readings from a table', 'One row per reading: time, pressure, temperature (or time and the volume collected, when the leak is measured by volume). A heading may name the columns in any order and give their units (<b>Pressure (bar)</b>); without units the numbers are read in the units of the table. Clock times (08:15) count from the first row. More than ' + NR + ' readings are averaged into ' + NR + '. They take the place of those that stand there.'));
        // before the page works it out: a pipe of the list writes its size, a size typed by hand is an own size
        root.addEventListener('change', function (e) {
            var m = /^lr_s_(tub|id|od|k)_(\d+)$/.exec((e.target && e.target.id) || ''); if (!m) return; var n = m[2], T = G.WTS_tubulars, u = U();
            if (m[1] === 'tub') { var t = T && T.find(e.target.value), f = $('lr_s_id_' + n); if (t) { if (!(u && u.applyCanonical && u.applyCanonical(f, t.id) !== null)) f.value = t.id; $('lr_s_w_' + n).value = r4((t.od - t.id) / 2); } else { $('lr_s_w_' + n).value = ''; if (str('lr_s_top_' + n) + str('lr_s_bot_' + n) === '') f.value = ''; } }      // a row without depths is free again
            else if (m[1] === 'id') { var a = T && T.find(str('lr_s_tub_' + n)), v = canon(function () { return num('lr_s_id_' + n); }); if (!a || Math.abs(a.id - v) > 5e-4) { $('lr_s_tub_' + n).value = ''; $('lr_s_w_' + n).value = ''; } } else if (m[1] === 'od') $('lr_s_iw_' + n).value = '';
        }, true);
        var bx = $('lr_pastebox'), F = K.mount(KEY, root, FORM); if (!F) { if (bx) bx.remove(); return; } if (bx) { bx.firstChild.setAttribute('data-help', 'test'); root.appendChild(bx); } var side = D.createElement('div'), rc = $('lr_rows').closest('.card'); side.className = 'lr-side'; rc.classList.add('lr-r'); rc.parentNode.insertBefore(side, rc); side.appendChild(rc); side.appendChild($('lr_sg').closest('.pgk-box'));      // the readings and the folds stand beside the fields
        each($('lr_pipes').querySelectorAll('.pgk-name'), function (c) { c.classList.remove('pgk-name'); }); K.pasteGrid($('lr_rows'), { what: 'readings', along: true });
        PASTE = P ? P.mount({ id: 'lr', table: $('lr_rows'), get cols() { return cols(); }, max: NR, what: ['reading', 'readings'], ids: function (r, c) { var flow = str('lr_mode') === 'flow'; return (c === 0 ? 'lr_t_' : flow ? str('lr_leak') === 'liquid' ? 'lr_vl_' : 'lr_vg_' : c === 1 ? 'lr_p_' : 'lr_f_') + (r + 1); }, before: clock, after: group, done: function () { rowsNow(); } }) : null;
        root.addEventListener('click', function (e) { var l = e.target && e.target.closest ? e.target.closest('.val-error li') : null, y = l && $(l.getAttribute('data-k')); if (!y) return; e.stopPropagation(); G.WTS_panes.reveal(y, { focus: true, ring: true }); }, true);
        if (G.WTS_perfkit) G.WTS_perfkit.live($('lr_rows'), height); wide(F.panes ? F.panes.id() : 'test', F);
    }
    function render(body) {
        if (!body) return; var t = $('pgTitle'), s = $('pgSub'); if (t) t.textContent = TITLE; if (s) s.textContent = SUB; LAST = null; body.innerHTML = html(); var u = U(), k;
        if (u && u.tagInput) { for (k in UNITS) u.tagInput(k, UNITS[k]); for (k = 1; k <= NR; k++) { u.tagInput('lr_t_' + k, 'timeMin'); u.tagInput('lr_p_' + k, 'pressureG'); u.tagInput('lr_f_' + k, 'temperature'); u.tagInput('lr_vg_' + k, 'volumeFt3'); u.tagInput('lr_vl_' + k, 'volumeSmall'); } for (k = 1; k <= NS; k++) { u.tagInput('lr_s_id_' + k, 'lengthSmall'); u.tagInput('lr_s_od_' + k, 'lengthSmall'); u.tagInput('lr_s_top_' + k, 'length'); u.tagInput('lr_s_bot_' + k, 'length'); } }
        mount($('lr_root')); G.calcLeakRate(); var F = frame(); if (F) F.after(); height();
    }
    if (D && D.addEventListener) { D.addEventListener('wts:unit-system-changed', function () { if ($('lr_root') && LAST) { G.calcLeakRate(); var F = frame(); if (F) F.after(); } }); D.addEventListener('h2oil:pagechange', function () { if ($('lr_root')) height(); });
        // gauge pressures are taken to absolute with the pressure of the site
        D.addEventListener('wts:site-patm-changed', function () { if ($('lr_root')) { G.calcLeakRate(); var F = frame(); if (F) F.after(); } else if (G.WTS_shell && G.WTS_shell.markStale) G.WTS_shell.markStale([KEY], 'site atmospheric pressure'); }); }
    G.WTS_leakrate_page = { last: function () { return LAST; }, clock: clock, group: group, names: names, pieces: pieces };
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry[KEY] = { key: KEY, title: TITLE, navTitle: 'Leak Rate', sub: SUB, group: 'Well Test & Flowlines', icon: '&#8681;', badge: 'Leak test', bc: 'dc-b-green', desc: 'Leak past a closed downhole valve, plug or packer from a build-up, a meter or bubbles, with its uncertainty, against the limit you choose; and how long the test has to last.', render: render };
})();
// === SELF-TEST ===
(function () { var G = (typeof window !== 'undefined') ? window : globalThis; if (typeof console !== 'undefined') console[G.WTS_calcRegistry && G.WTS_calcRegistry.leakrate ? 'log' : 'error']('[leakrate self-test] registered'); })();
