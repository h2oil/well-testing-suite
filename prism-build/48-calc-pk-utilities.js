// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 helper module (no page): WTS_utilityForms — the form of the pages of Fluids & Utilities and two small sizing pages (release 6.6,
// docs/UI-PLAN.md 5.5 and 5.6). The pages draw themselves as they always did; the last line of their render function calls WTS_utilityForms.<route>(body),
// which hands the page to WTS_pageKit.mount(). Nothing here calculates: what reads otherwise on the screen than in the report is worked out from what the
// calculation left on the page or in window._pumpsz.
//
//   <route>(body)   fluid, vessel, pumpsz, arc, aircomp, gensz, cablesz, vdrop, elec, analogsig; gaspvt(root) and scale(root) for the two plug-in pages
//   motors()        a motor more or less on Generator Sizing: worked out again
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.document || null, P = {};
    function $(id) { return D && D.getElementById ? D.getElementById(id) : null; }
    function each(l, f) { [].forEach.call(l || [], f); }
    function words(e) { return e ? String(e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
    function mk(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
    function kit() { return G.WTS_pageKit || null; }
    function metric() { var u = G.WTS_units; return !!(u && u.getSystem && u.getSystem() === 'metric'); }
    function num(x, dp) { return G.WTS_fmtNum ? G.WTS_fmtNum(x, dp, dp) : x.toFixed(dp); }
    function off(e) { if (!e) return; e.classList.add('wts-pane-off'); e.setAttribute('inert', ''); e.setAttribute('aria-hidden', 'true'); }
    function stored(id) { var v = '', e = $(id); if (e && G.WTS_units) G.WTS_units.runCanonical(function () { v = e.value; }); return v; }
    function titled(root, sel, t) { return [].filter.call(root.querySelectorAll(sel), function (b) { var h = b.querySelector('.rbox-title,.card-title'); return h && words(h).toLowerCase().indexOf(t.toLowerCase()) === 0; })[0] || null; }
    function rowOf(b, label) { return [].filter.call(b ? b.querySelectorAll('.rrow:not(.rp-skip)') : [], function (y) { return words(y.querySelector('.rl')).toLowerCase().indexOf(label.toLowerCase()) === 0; })[0] || null; }
    // a result line that reads otherwise on the screen (unit of the header): the line of the report stays, closed
    function twin(row, html, label) {
        if (!row) return; var t = row.nextElementSibling, v = row.querySelector('.rv'); if (!t || !t.classList.contains('pk-twin')) { t = mk('div', 'rrow rp-skip pk-twin'); t.setAttribute('data-rp-nosnap', ''); row.parentNode.insertBefore(t, row.nextSibling); }
        t.innerHTML = '<span class="rl">' + (label || row.querySelector('.rl').innerHTML) + '</span><span class="rv">' + html + '</span>'; if (v && v.style.color) t.lastChild.style.color = v.style.color; off(row); return t.lastChild;
    }
    // something of a result box behind a closed line in it; it stays in the report
    function fold(title, key, parts, says) {
        parts = parts.filter(Boolean); if (!parts.length || parts[0].closest('.wts-fold')) return; var s = mk('section', 'wts-fold', '<button type="button" class="wts-fold-b"><span class="wts-fold-t">' + title + '</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"></div>');
        parts[0].parentNode.insertBefore(s, parts[0]); parts.forEach(function (x) { s.lastChild.appendChild(x); }); G.WTS_ui.fold(s, { key: key, sum: function () { return says || ''; } });
    }
    // the old card without fields (a method, a guide) as a closed line at the foot of the card it is about
    function under(F, title, card) { var c = card.nodeType ? card : titled(F.root, '.card', card); each(F.root.querySelectorAll('.wts-fold'), function (f) { if (f.querySelector('.wts-fold-t').textContent === title && c && !c.contains(f)) c.appendChild(f); }); }
    // a card without fields (a small table, a guide) stands beside the result where there is room, not under it
    function beside(F) { if (F && F.out) F.out.classList.add('pk-side'); }
    // the words of a closed fold with nothing entered in it
    function foldText(F, id, text) { F.folds.forEach(function (f) { if (!f.api || (f.o.ids || []).indexOf(id) < 0) return; var v = f.el.querySelector('.wts-fold-v'), sum = f.api.sum; f.api.sum = function () { sum(); if (!words(v)) v.textContent = text; }; f.api.sum(); }); }
    // the names of the fields without the unit that stands behind the field anyway
    function plain(ids, unit) { var o = {}; ids.forEach(function (i) { var l = $(i).closest('.fg-item').querySelector('label'); o[i] = words(l).replace(unit, '').trim(); }); return o; }
    // every field stayed in its card: the report needs no table of moved fields
    function asItStands(route) { if (G.WTS_rpOrder) delete G.WTS_rpOrder[route]; }
    var ABOVE = { above: true };
    function pos(n, u) { return [n, 0, Infinity, u || '', ABOVE]; }
    function pf(n) { return [n || 'Power factor', 0, 1, '', ABOVE]; }

    // ── Fluid Properties: four small calculators, open beside each other ──
    // A report holds the calculators somebody used, as before (it held the open tab and the ones that were calculated); with none used the first pair, as before.
    var FL = { used: {}, last: '', marks: null };      // kept while the page is drawn again (number format), not longer
    P.fluid = function (body) {
        var F;
        function own(k) { return [].some.call(body.querySelectorAll('[data-fl=' + k + '] input[id]'), function (e) { var v = stored(e.id); return v === '' || Math.abs(v - e.defaultValue) > 1e-9 * Math.max(1, Math.abs(e.defaultValue)); }); }
        function marks() {
            var on = {}, mine = {}, n0 = 0; ['api', 'bp', 'sf'].forEach(function (k) { mine[k] = !!FL.used[k] || own(k); on[k] = mine[k] && (k === FL.last || k === 'api' || !!$(k + '_res').querySelector('.rbox')); n0 += on[k] ? 1 : 0; }); if (!n0) on.api = true;      // with more than one a section of the report carries the name of its calculator
            each(body.querySelectorAll('[data-fl]'), function (c) { var k = c.getAttribute('data-fl'), n = c.querySelector('.pk-not'); c.classList.toggle('rp-skip', !on[k]); if (on[k] && n0 > 1) c.setAttribute('data-pane', { api: 0, bp: 1, sf: 2 }[k]); else c.removeAttribute('data-pane'); if (n) n.hidden = mine[k]; });
        }
        each(body.querySelectorAll('[data-fl]'), function (c) { var t = c.querySelector('.card-title'); if (c.getAttribute('data-fl') !== 'api') { var n = mk('button', 'pk-not rp-skip', 'typical values, not in the report'); n.type = 'button'; n.title = 'The report holds the calculators you used. A changed value puts this one in, and so does a press here.'; n.addEventListener('click', function () { FL.used[c.getAttribute('data-fl')] = true; marks(); G.WTS_ui.done(words(t.firstChild) + ' is in the report now, with its typical values'); }); n.hidden = true; t.classList.add('pk-notes'); t.appendChild(n); } });
        F = kit().mount('fluid', body, { form: 'B', live: [['calcAPIcorr', 'fp_res'], ['calcBubblePoint', 'bp_res'], ['calcShrinkage', 'sf_res']], res: ['fp_res2'], cards: ['Oil Gravity', 'Quick SG', 'Bubble Point', 'Shrinkage'],
            fold: [['How the API correction works', '#fl_m_api'], ['How the bubble point is worked out', '#fl_m_bp'], ['How the shrinkage is worked out', '#fl_m_sf']],
            card: { 'Oil Gravity Conversion': { help: 'api' }, 'Quick SG ↔ API Conversion': { help: 'sg' }, 'Bubble Point Pressure Estimation': { help: 'bp' }, 'Shrinkage Factor Estimate': { help: 'shrink' } },
            short: { fp_api: 'Observed API', fp_t: 'Observed temp', bp_gg: 'Gas gravity' },
            after: function () { marks(); },
            rules: { fp_api: ['Observed API gravity', -131.5, Infinity, '°API', ABOVE], fp_t: ['Observed temperature', -459.67, Infinity, '°F'], fp_sg: pos('Specific gravity'), fp_api2: ['API gravity', -131.5, Infinity, '°API', ABOVE], bp_api: pos('Oil gravity', '°API'), bp_gor: pos('GOR'), bp_gg: pos('Gas gravity'), bp_st: ['Separator temperature', -459.67, Infinity, '°F'], bp_rt: ['Reservoir temperature', -459.67, Infinity, '°F'],
                bp_sp: ['Separator pressure', -14.7, Infinity, 'psig', ABOVE], sf_sp: ['Separator pressure', 0, Infinity, 'psig'], sf_st: ['Separator temperature', -459.67, Infinity, '°F'], sf_gg: pos('Gas gravity'), sf_api: pos('Oil gravity', '°API') } });
        if (!F) return; asItStands('fluid');
        under(F, 'How the API correction works', 'Oil Gravity'); under(F, 'How the bubble point is worked out', 'Bubble Point'); under(F, 'How the shrinkage is worked out', 'Shrinkage');
        var fm = titled(F.root, '.card', 'Bubble Point').querySelector('.info-bar'); if (fm) $('fl_m_bp').insertBefore(fm, $('fl_m_bp').querySelector('.info-bar'));
        F.root.addEventListener('input', touched, true); F.root.addEventListener('change', touched, true);
        function touched(e) {
            if (typeof __pageRestoring !== 'undefined' && __pageRestoring) return; var c = e.target.closest && e.target.closest('[data-fl]'), k = c && c.getAttribute('data-fl'), h = G.WTS_help && G.WTS_help.dock; if (!k) return; // eslint-disable-line no-undef
            if (h && h.busy && h.busy()) { c.classList.remove('rp-skip'); return; }      // an example of the help that comes or goes is no entry of the user: the card is worked out, marks() then looks at its values
            if (!FL.used[k] || FL.last !== k) { FL.used[k] = true; FL.last = k; marks(); }
        }
        pair(F, 'fp_sg', 'sgToAPI', 'fp_api2', 'apiToSG', 'fp_res2'); FL.marks = marks; marks();
    };
    // two fields that follow each other: an entry in one writes the other
    function pair(F, a, fa, b, fb, res) {
        $(res).innerHTML = '<div class="pgk-wait rp-skip">Type one, the other follows.</div>';
        F.root.addEventListener('change', function (e) { if (typeof __pageRestoring !== 'undefined' && __pageRestoring) return; var f = e.target.id === a ? fa : e.target.id === b ? fb : null; if (f) { G[f](); F.after(); } }); // eslint-disable-line no-undef
    }

    // ── Vessel / Pipe Calculator ─────────────────────────────────────
    P.vessel = function (body) {
        var R = {};
        [['vs', 'vs_r', 'Inside radius'], ['vh', 'vh_d', 'Inside diameter']].forEach(function (x) { R[x[0] + '_p'] = pos('Design pressure', 'psi'); R[x[1]] = pos(x[2], 'in'); R[x[0] + '_s'] = pos('Allowable stress', 'psi'); R[x[0] + '_e'] = pf('Joint efficiency'); R[x[0] + '_ca'] = ['Corrosion allowance', 0, Infinity, 'in']; });
        kit().mount('vessel', body, { form: 'B', live: [['calcVesselShell', 'vs_res'], ['calcVesselHead', 'vh_res']], rules: R, card: { 'Cylindrical Shell — ASME': { help: 'shell' }, '2:1 Elliptical Head — ASME': { help: 'head' } } });
    };

    // ── Pump Size Estimation ─────────────────────────────────────────
    P.pumpsz = function (body) {
        var len = ['length', 'm'], F = kit().mount('pumpsz', body, { live: [['calcPumpSz', 'ps_res']], now: 'Power Required',
            units: { ps_t: ['temperature', 'degC'], ps_hs: len, ps_hd: len, ps_ls: len, ps_ld: len },
            left: [{ head: 'Liquid', ids: ['ps_q', 'ps_liq', 'ps_api', 'ps_mu', 'ps_t', 'ps_vp'] }, { head: 'Suction', ids: ['ps_ps', 'ps_hs', 'ps_ls'] }, { head: 'Discharge', ids: ['ps_pd', 'ps_hd', 'ps_ld'] }, { head: 'Pipe and pump', ids: ['ps_pipe', 'ps_eff'] }],
            short: { ps_ps: 'Pressure', ps_hs: 'Static head', ps_ls: 'Pipe length', ps_pd: 'Pressure', ps_hd: 'Static head', ps_ld: 'Pipe length', ps_api: 'API gravity' },
            rules: { ps_q: pos('Flow rate'), ps_api: ['API gravity', -131.5, Infinity, '°API', ABOVE], ps_mu: pos('Viscosity', 'cP'), ps_t: ['Temperature', -273.15, Infinity, '°C'], ps_vp: ['Vapour pressure', 0, Infinity, 'psia'], ps_ps: ['Suction pressure', -14.7, Infinity, 'psig'], ps_pd: ['Discharge pressure', -14.7, Infinity, 'psig'], ps_hs: ['Static head of the suction side', -Infinity, Infinity, 'm'], ps_hd: ['Static head of the discharge side', -Infinity, Infinity, 'm'],
                ps_ls: ['Suction pipe length', 0, Infinity, 'm'], ps_ld: ['Discharge pipe length', 0, Infinity, 'm'], ps_eff: ['Pump efficiency', 1, 100, '%'] },
            gate: [{ ids: ['ps_api'], on: function () { return $('ps_liq').value === 'oil'; }, why: 'Counts for crude oil only: the density of the other liquids is fixed' }, { ids: ['ps_t'], on: function () { return false; }, why: 'For the report only: enter the viscosity and the vapour pressure at this temperature' }],
            after: function (F) {
                var b = titled(F.root, '.rbox', 'Pump Sizing'), x = G._pumpsz; if (!b || !x || metric()) return; var ft = function (m, dp) { return num(m / 0.3048, dp) + ' ft (' + num(m, dp) + ' m)'; };
                twin(rowOf(b, 'Pipe Velocity'), num(x.V / 0.3048, 2) + ' ft/s (' + num(x.V, 2) + ' m/s)'); twin(rowOf(b, 'Total Dynamic Head'), ft(x.TDH, 1)); twin(rowOf(b, 'Suction Losses'), ft(x.hf_suc, 2)); twin(rowOf(b, 'Discharge Losses'), ft(x.hf_dis, 2)); twin(rowOf(b, 'NPSHa'), ft(x.NPSHa, 2));
            } });
        beside(F);
    };

    // ── ARC valve, air compressor ────────────────────────────────────
    P.arc = function (body) {
        kit().mount('arc', body, { live: [['calcARC', 'av_res']], now: 'Recommended Valve', left: [{ head: 'Flow', ids: ['av_qn', 'av_qmin', 'av_api'] }, { head: 'Pressures', ids: ['av_pso', 'av_pdn', 'av_ret'] }], fold: [['About ARC valves', 'About ARC']],
            gate: [{ ids: ['av_api'], on: function () { return false; }, why: 'For the report only: the valve is picked by the recirculation flow' }],
            short: { av_qn: 'Normal process flow', av_qmin: 'Minimum process flow', av_pso: 'Discharge at shutoff', av_pdn: 'Discharge at normal flow', av_ret: 'Bypass return' },
            rules: { av_qn: pos('Normal process flow'), av_qmin: pos('Minimum process flow'), av_api: ['API gravity', -10, Infinity, '°API'], av_pso: ['Discharge pressure at shutoff', 0, Infinity, 'psig'], av_pdn: ['Discharge pressure at normal flow', 0, Infinity, 'psig'] } });
    };
    P.aircomp = function (body) {
        beside(kit().mount('aircomp', body, { live: [['calcAirComp', 'ac_res']], now: function (F) { return ['Capacity', F.val('Selected Capacity')]; }, left: [{ head: 'Air', ids: ['ac_q', 'ac_p'] }, { head: 'Duty', ids: ['ac_duty', 'ac_app', 'ac_of'] }], short: { ac_of: 'Oil-free' }, gate: [{ ids: ['ac_p'], on: function () { return false; }, why: 'For the report only: capacity, receiver and type follow the air flow and the duty' }], rules: { ac_q: pos('Air flow', 'SCFM'), ac_p: pos('Required pressure', 'psig') } }));
    };

    // ── Generator Sizing: the list of motors draws itself again after a motor more or less ──
    P.gensz = function (body) {
        beside(kit().mount('gensz', body, { live: [['calcGenSz', 'gs_res']], now: function (F) { return ['Set', F.val('Standard Size').replace(/\s*\(.*$/, '')]; }, left: [{ head: 'Loads', ids: ['gs_nm', 'gs_pf', 'gs_v', 'gs_mode'] }, { card: 'Motors', line: false, help: 'motors' }],
            short: { gs_nm: 'Loads without a motor', gs_v: 'Voltage' }, rules: { gs_nm: ['Load without a motor', 0, Infinity, 'kW'], gs_pf: pf(), gs_v: pos('Generator voltage', 'V') } }));
        var t = titled(body, '.card', 'Motors'), b = t && t.querySelector('button[onclick*=addGenMotor]'); if (!t) return; t.classList.add('pk-mot');
        if (!t.querySelector('[onclick*=addGenMotor]')) { b = mk('button', 'wts-b pgk-add rp-skip', '+ Add motor'); b.type = 'button'; b.addEventListener('click', function () { G.addGenMotor(); }); t.appendChild(b); }
    };
    P.motors = function () { var F = kit() && kit().get('gensz'); if (!F || !F.live) return false; F.run(); return true; };

    // ── Cable Sizing, Voltage Drop ───────────────────────────────────
    P.cablesz = function (body) {
        var all = false;
        beside(kit().mount('cablesz', body, { live: [['calcCableSz', 'cs_res']], units: { cs_l: ['length', 'm'], cs_amb: ['temperature', 'degC'] }, left: [{ head: 'Load', ids: ['cs_sys', 'cs_v', 'cs_i', 'cs_pf'] }, { head: 'Run', ids: ['cs_l', 'cs_lay', 'cs_amb'] }],
            rules: { cs_v: pos('Voltage', 'V'), cs_i: pos('Load current', 'A'), cs_pf: pf(), cs_l: ['One-way length', 0, Infinity, 'm'] },
            now: function (F) { var b = titled(F.root, '.rbox', 'Recommended'); return b ? ['Cable', words(b.querySelector('.rbox-title')).replace(/^Recommended:\s*/, '').replace(/\s*All \d+ sizes.*$/, '')] : null; },
            after: function (F) {                    // the first size that fits with three on each side; a press shows all
                var b = titled(F.root, '.rbox', 'Recommended'); if (!b) return; var R = [].slice.call(b.querySelectorAll('tr')).slice(1), n = -1, t = b.querySelector('.rbox-title'), x = t.querySelector('button'); R.forEach(function (r, i) { if (n < 0 && words(r.cells[4]) === 'OK') n = i; }); var m = n < 0 ? R.length - 4 : n;
                if (!x) { x = mk('button', 'wts-b pgk-col rp-skip', 'All ' + R.length + ' sizes'); x.type = 'button'; x.setAttribute('data-rp-nosnap', ''); x.addEventListener('click', function () { all = !all; F.after(); }); t.appendChild(x); }
                x.setAttribute('aria-pressed', all ? 'true' : 'false'); R.forEach(function (r, i) { var away = !all && Math.abs(i - Math.min(Math.max(m, 3), R.length - 4)) > 3; each(r.cells, function (c) { c.classList.remove('pk-bad'); c.classList.toggle('pgk-x', away); });      // the cells and not the row: the report prints every size
                    if (words(r.cells[4]) !== 'OK') { var I = parseFloat(stored('cs_i')); if (parseFloat(words(r.cells[1]).replace(/,(?=\d{3})/g, '')) < I) r.cells[1].classList.add('pk-bad'); if (parseFloat(words(r.cells[3]).replace(',', '.')) > 5) r.cells[3].classList.add('pk-bad'); } });
            } }));
        $('cs_lay').closest('.fg-item').classList.add('pgk-long');
    };
    P.vdrop = function (body) {
        beside(kit().mount('vdrop', body, { live: [['calcVDrop', 'vd_res']], units: { vd_l: ['length', 'm'] }, now: 'Drop %', left: [{ head: 'Load', ids: ['vd_lt', 'vd_sys', 'vd_v', 'vd_i', 'vd_pf'] }, { head: 'Cable', ids: ['vd_l', 'vd_mm', 'vd_con', 'vd_ins'] }],
            rules: { vd_v: pos('Voltage', 'V'), vd_i: ['Load current', 0, Infinity, 'A'], vd_pf: pf(), vd_l: ['One-way length', 0, Infinity, 'm'] },
            checks: function (F) { var s = F.val('Status'), d = F.val('Drop %'), l = (/limit: (\d+%)/.exec(d) || [])[1] || ''; d = d.split(' %')[0]; return s === 'OK' ? [{ st: 'ok', text: 'The drop of ' + d + ' % is inside the limit of ' + l }] : s === 'WARNING' ? [{ st: 'warn', text: 'The drop of ' + d + ' % is just over the limit of ' + l + ': take the next larger cable' }] : s === 'NOT OK' ? [{ st: 'bad', text: 'The drop of ' + d + ' % is over the limit of ' + l + ': take a larger cable or a shorter run' }] : []; } }));
    };

    // ── Electrical & Pumps ───────────────────────────────────────────
    P.elec = function (body) {
        var F = kit().mount('elec', body, { form: 'B', live: [['calcElec', 'el_res'], ['calcMudPump', 'mp_res']], res: ['el_res2'],
            card: { '3-Phase Motor Current': { help: 'motor' }, 'Mud Pump Output (Triplex)': { help: 'mudpump' }, 'kW ↔ HP Conversion': { help: 'kwhp' } }, short: { mp_eff: 'Volumetric efficiency' },
            rules: { el_v: pos('Supply voltage', 'V'), el_kw: ['Power rating', 0, Infinity, 'kW'], el_pf: pf(), mp_d: pos('Liner diameter', 'in'), mp_sl: pos('Stroke length', 'in'), mp_eff: ['Volumetric efficiency', 1, 100, '%'], mp_spm: ['Strokes per minute', 0, Infinity, ''], mp_n: ['Number of pumps', 1, 6, ''] } });
        if (!F) return; asItStands('elec'); pair(F, 'el_kw2', 'kwToHP', 'el_hp', 'hpToKW', 'el_res2');
    };

    // ── Analog Signal ────────────────────────────────────────────────
    P.analogsig = function (body) {
        var u = mk('span', 'pk-u rp-skip'); u.setAttribute('data-rp-nosnap', '');
        beside(kit().mount('analogsig', body, { live: [['calcAnalogSig', 'as_res']], now: 'Process Value', left: [{ head: 'Signal', ids: ['as_type', 'as_val'] }, { head: 'Range of the transmitter', ids: ['as_lo', 'as_hi'] }], short: { as_lo: 'Low end (4 mA, 0 V)', as_hi: 'High end (20 mA, 10 V)' },
            checks: function () {                    // what the calculation says about the signal stands with the check lines; the report has its own line
                var l = []; each($('as_res').querySelectorAll('.info-bar,.as-fault'), function (d) { l.push({ st: d.classList.contains('as-fault') ? 'bad' : 'warn', text: d.innerHTML }); off(d); }); return l;
            },
            after: function () { u.textContent = { mA: 'mA', V: 'V' }[$('as_type').value] || ''; } }));
        $('as_val').insertAdjacentElement('afterend', u); u.textContent = 'mA';
    };

    // ── the two plug-in pages ────────────────────────────────────────
    P.gaspvt = function (root) {
        var T = [-40, 700, '°F'], pr = function (n, o) { return [n, 0, 30000, 'psia', o || ABOVE]; }, pc = function (n) { return [n, 0, 100, 'mol %', { blank: true }]; };
        var F = kit().mount('gaspvt', root, { res: ['gp_res'], now: 'Z, Dranchuk', chartMin: 140,
            left: [{ head: 'Gas', ids: ['gp_sg', 'gp_co2', 'gp_h2s', 'gp_n2'] }, { head: 'Conditions', ids: ['gp_p', 'gp_t'] }, { fold: 'Separator conditions', key: 'sep', ids: ['gp_psep', 'gp_tsep'], mark: [] }],
            right: { '*': ['Z-factor', 'Gas Properties', 'At Separator', { box: 'Z vs Pressure', wide: true }, 'Pseudo-critical', 'Checks'] }, short: { gp_p: 'Pressure, absolute', gp_psep: 'Pressure, absolute', gp_tsep: 'Temperature', gp_co2: 'CO2, mol %', gp_h2s: 'H2S, mol %', gp_n2: 'N2, mol %' },
            rules: { gp_p: pr('Pressure'), gp_t: ['Temperature'].concat(T), gp_co2: pc('CO2'), gp_h2s: pc('H2S'), gp_n2: pc('N2'), gp_psep: pr('Separator pressure', { above: true, blank: true }), gp_tsep: ['Separator temperature'].concat(T, [{ blank: true }]) },
            after: function (F) {
                var b = titled(F.root, '.rbox', 'Z vs Pressure'), c = titled(F.root, '.rbox', 'Checks'), at = { 'Z-factor': 'z', 'Gas Properties': 'g', 'At Separator': 's', 'Z vs Pressure': 'c', 'Pseudo-critical': 'p' }; if (!b) return; b.classList.add('pk-chart');
                fold('Table of 11 pressures', 'gaspvt_table', [b.querySelector('.pgk-scroll') || b.querySelector('table')]); Object.keys(at).forEach(function (t) { var x = titled(F.root, '.rbox', t); if (x) x.setAttribute('data-at', at[t]); }); var sep = !!titled(F.root, '.rbox', 'At Separator'); $('gp_res').classList.toggle('has-sep', sep); titled(F.root, '.rbox', 'Pseudo-critical').classList.toggle('pk-two', sep);
                if (c && ![].some.call(c.children, function (x) { return !x.matches('.rbox-title,.wts-pane-off'); })) off(c);      // its lines stand on top of the results
            } });
        if (F) foldText(F, 'gp_psep', 'not entered'); return F;
    };
    P.scale = function (root) {
        var I = ['na', 'k', 'ca', 'mg', 'ba', 'sr', 'fe', 'cl', 'so4', 'hco3', 'co3'].map(function (x) { return 'sc_' + x; });
        $('sc_tds').placeholder = 'sum of ions'; $('sc_tds').title = 'Empty: the sum of the ions is used';
        return kit().mount('scale', root, { res: ['sc_res'], now: 'Calcite', short: Object.assign(plain(I, /,\s*mg\/L$/), { sc_tds: 'TDS, measured' }), chartMin: 150,
            left: [{ head: 'Conditions', ids: ['sc_t', 'sc_p', 'sc_ph', 'sc_tds'] }, { head: 'Ions, mg/L', ids: I, cols: 2 }], right: { '*': ['Oddo', 'Calcium Carbonate', { box: 'Saturation Index vs', wide: true }, 'Water Analysis'] },
            after: function (F) {
                var a = titled(F.root, '.rbox', 'Water Analysis'), s = titled(F.root, '.rbox', 'Saturation Index vs'), o = titled(F.root, '.rbox', 'Oddo'); if (!a || !s || !o) return; s.classList.add('pk-chart'); a.classList.add('pk-two');
                [[a, 'Ions in mg/L, mol/L and meq/L', 'scale_ions'], [s, 'Table of the index at each temperature', 'scale_table']].forEach(function (x) { fold(x[1], x[2], [x[0].querySelector('.pgk-scroll') || x[0].querySelector('table')]); });
                each(o.querySelectorAll('.rrow'), function (y) { var n = words(y.querySelector('.rl')), l = [].filter.call(o.querySelectorAll('.wts-pane-off'), function (d) { return words(d).replace(/^\S\s/, '').indexOf(n) === 0; })[0]; if (l && l.style.color) twin(y, y.querySelector('.rv').innerHTML).style.color = l.style.color; });      // the colour of its line on top
            } });
    };

    // without the frame (a test page without it) every page stays as it draws itself
    Object.keys(P).forEach(function (k) { var f = P[k]; P[k] = function (a, b) { return kit() && G.WTS_ui ? f(a, b) : null; }; });
    G.WTS_utilityForms = P;
    if (D && D.addEventListener) {
        D.addEventListener('h2oil:pagechange', function () { if (!$('pgk_fluid')) FL = { used: {}, last: '', marks: null }; else if (FL.marks) FL.marks(); });
        ['wts:project-new', 'wts:project-loaded', 'wts:well-changed'].forEach(function (n) { D.addEventListener(n, function () { FL.used = {}; FL.last = ''; if (FL.marks && $('pgk_fluid')) FL.marks(); }); });
    }
    if (D && D.head && D.createElement && !$('pk_util_css')) {
        var s = mk('style'); s.id = 'pk_util_css';
        s.textContent = '.card-title.pk-notes{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 10px}.pk-not{font:italic 400 11.5px/16px inherit;font-family:inherit;text-transform:none;letter-spacing:0;color:var(--text2);margin:0 0 0 auto;padding:0;border:0;background:none;cursor:pointer;text-decoration:underline dotted}.pk-not[hidden]{display:none}#pgk_fluid .pgk-cards .fg.wts-line{--wts-uw:60px;--wts-fw:88px}#fl_m_bp .info-bar+.info-bar{margin-top:4px}.pgk .pgk-cards .val-error{margin:0;background:none;line-height:1.35}.pgk .wts-line>.fg-item>span.pk-u.pk-u.pk-u{grid-column:3;margin:0;align-self:center;font-size:11.5px}#pgk_vessel .wts-out .rrow .rl{min-width:27%}#pgk_vessel .pgk-cards .wts-io{--wts-in:205px;--wts-out:232px}#pgk_elec .rrow .rl{min-width:46%;overflow-wrap:normal}' +
            '.pgk .pgk-cards>.card>.wts-fold{margin:6px -12px -6px;border-width:1px 0 0;border-radius:0;background:none}' +
            // a guide beside the result
            '.pgk .wts-out.pk-side{display:flex;flex-wrap:wrap;align-items:flex-start;gap:8px}.pgk .pk-side>*{flex:1 1 100%;min-width:0;box-sizing:border-box;margin:0}.pgk .pk-side>.pgk-say:empty{display:none}.pgk .pk-side>.pgk-res{flex:1 1 340px;max-width:560px}.pgk .pk-side>.pgk-res.wts-out--col{columns:auto}.pgk .pk-side>.card{flex:1 1 230px;max-width:560px;padding:8px 12px}.pgk .pk-side>.card .card-title{margin-bottom:4px}.pgk .pk-side>.card .info-bar{margin:0!important;padding:3px 0;border:0;background:none;color:var(--text2)}.pgk .pk-side>.card .info-bar b{color:var(--text)}' +
            // Gas PVT and Scale: what one came for first, the chart over the full width, its table under it
            '.main:not([data-w=s]):not([data-w=m]) .pgk #gp_res.pgk-flex{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0}.main:not([data-w=s]):not([data-w=m]) .pgk #gp_res.pgk-flex>*{margin:0}.main:not([data-w=s]):not([data-w=m]) .pgk #gp_res>:is(.val-error,.pgk-wait,.wts-fold,[data-at=c]){grid-column:1/-1}' +
            '.main:not([data-w=s]):not([data-w=m]) .pgk #gp_res>[data-at=z]{grid-area:1/1}.main:not([data-w=s]):not([data-w=m]) .pgk #gp_res>[data-at=g]{grid-area:1/2/3/3}.main:not([data-w=s]):not([data-w=m]) .pgk #gp_res>:is([data-at=p],[data-at=s]){grid-area:2/1}.main:not([data-w=s]):not([data-w=m]) .pgk #gp_res.has-sep>[data-at=p]{grid-area:4/1/5/3}.pgk .pgk-res>.rbox.wts-pane-off{position:absolute}' +
            '.main:not([data-w=s]) .uc-row .fg-item{flex:1 1 120px;min-width:0}.pk-bad::after{content:" ✗";color:var(--red)}.pgk .pk-chart{display:flex;flex-wrap:wrap;gap:0 8px}.pgk .pk-chart>*{flex:1 1 100%;min-width:0;box-sizing:border-box}.pgk .pk-chart>.wts-fold{flex:1 1 240px;order:3;margin:0}.pgk .pk-chart>.wts-fold.is-open{flex-basis:100%}.main:not([data-w=s]) .pk-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:22px}.main:not([data-w=s]) .pk-two>:is(.rbox-title,.wts-fold){grid-column:1/-1}.pk-two>.wts-fold{order:9}.pk-two>.wts-pane-off{position:absolute}' +
            '.pk-mot #gs_motors>.fg-grid{grid-template-columns:minmax(0,1fr) minmax(0,1.6fr) 62px 28px!important}.pk-mot #gs_motors :is(input,select){height:26px;padding:2px 6px;font-size:13px;box-sizing:border-box;width:100%;min-width:0}.pk-mot #gs_motors button{height:26px;min-height:0;padding:0!important;justify-content:center}' +
            '@media (pointer:coarse){.pk-mot #gs_motors>.fg-grid{grid-template-columns:minmax(0,1fr) minmax(0,1.6fr) 62px 36px!important}.pk-mot #gs_motors :is(input,select,button){height:36px;font-size:16px}}';
        D.head.appendChild(s);
    }
})();
